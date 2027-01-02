-- FR-REQ-017, FR-RSP-014, ADR-0026: a patient can ask with a name that is not in the list. The
-- pharmacist says which medicine of the list it is, and only that can be reserved.
-- Rather fail and be started again than make everybody wait behind a long lock.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO admin.parameter (id, standard, least, most, unit, mode) VALUES
  ('P-68', 2, 0, 5, 'count', 'LIVE'),
  -- Must stay shorter than P-19. Whoever adds P-19 also adds that rule to check_parameter_set.
  ('P-69', 30, 7, 60, 'days', 'LIVE');
--> statement-breakpoint
SELECT admin.add_parameters('0016');
--> statement-breakpoint
-- One letter for everything that a reader takes for the same, as `simplify` in the search.
CREATE FUNCTION catalogue.same_letters(input text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT lower(regexp_replace(
    normalize(translate(normalize(input, NFKC),
      'أإآئيىێكگپچژةەؤۆڕڵڤھ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹',
      'اااایییککبجزههوورلفه01234567890123456789'), NFKD),
    '[\u0300-\u036F\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06ED\u200C\u200D]', '', 'g'))
$$;
--> statement-breakpoint
-- Its words. Letters and digits stand apart: "xanax1mg" is also "xanax 1 mg".
CREATE FUNCTION catalogue.comparable(input text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT btrim(regexp_replace(regexp_replace(regexp_replace(catalogue.same_letters(input),
    '([0-9])([^0-9])', '\1 \2', 'g'),
    '([^0-9])([0-9])', '\1 \2', 'g'),
    '[^a-z0-9\u0621-\u064A\u066E-\u06D3]+', ' ', 'g'))
$$;
--> statement-breakpoint
-- Kept, so that not every typed name writes all of them again.
ALTER TABLE catalogue.controlled_name
  ADD COLUMN joined text NOT NULL
    GENERATED ALWAYS AS (replace(catalogue.comparable(search_key), ' ', '')) STORED;
--> statement-breakpoint
-- INV-09: whether a text has the name of a controlled medicine in it. Neighbouring words are also
-- read together ("xan ax", "x a n a x"), digits also as letters ("m0rph1ne"), and Arabic words also
-- without the article and the short words that are written with them ("and the", "for the"). A word
-- counts too if it only begins with a name of five letters or more ("tramadolhcl", or a Kurdish
-- ending). Not if it ends with one: apomorphine is another medicine. A wrong spelling still gets
-- through: H-11, the pharmacist decides.
CREATE FUNCTION catalogue.names_controlled(typed text) RETURNS boolean LANGUAGE sql STABLE AS $$
  WITH spelled (words) AS (
    SELECT catalogue.comparable(typed)
    UNION SELECT catalogue.comparable(translate(catalogue.same_letters(typed), '01345', 'oieas'))
    UNION SELECT catalogue.comparable(translate(catalogue.same_letters(typed), '01345', 'oleas'))
  ), written (words) AS (
    SELECT string_to_array(words, ' ') FROM spelled
    UNION SELECT string_to_array(
      regexp_replace(words, '(^| )([وف]?([بک]?ال|لل|[بکل])|[وف])(?=[^ ]{3})', '\1', 'g'), ' ')
    FROM spelled
  ), together (name) AS (
    SELECT array_to_string(w.words[first:last], '')
    FROM written w
    CROSS JOIN generate_series(1, cardinality(w.words)) AS first
    -- No blocked name has more letters than this.
    CROSS JOIN generate_series(first, least(first + 40, cardinality(w.words))) AS last
  )
  SELECT EXISTS (
      SELECT 1 FROM catalogue.controlled_name c WHERE c.joined IN (SELECT t.name FROM together t))
    OR EXISTS (
      SELECT 1 FROM catalogue.controlled_name c
      JOIN (SELECT DISTINCT unnest(w.words) AS word FROM written w) t
        ON starts_with(t.word, c.joined)
      WHERE char_length(c.joined) >= 5)
$$;
--> statement-breakpoint
-- An empty product must not pass as "not controlled".
CREATE OR REPLACE FUNCTION catalogue.assert_product_allowed(product uuid) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  found_product catalogue.product%ROWTYPE;
BEGIN
  SELECT * INTO found_product FROM catalogue.product p WHERE p.id = product FOR SHARE;
  IF NOT FOUND OR found_product.controlled OR found_product.status = 'recalled' THEN
    RAISE EXCEPTION 'INV-09: this medicine cannot be requested or offered'
      USING ERRCODE = 'check_violation';
  END IF;
END $$;
--> statement-breakpoint
-- FR-REQ-002: exactly one of a product, a typed name, or the mark that its text was deleted.
-- The lengths are P-70.
ALTER TABLE discovery.request_line
  ALTER COLUMN product_id DROP NOT NULL,
  ADD COLUMN typed_name       text CHECK (char_length(typed_name) BETWEEN 2 AND 80),
  ADD COLUMN typed_strength   text CHECK (char_length(typed_strength) BETWEEN 1 AND 30),
  ADD COLUMN typed_form       text CHECK (char_length(typed_form) BETWEEN 1 AND 30),
  ADD COLUMN typed_deleted_at timestamptz,
  ADD CONSTRAINT request_line_names_one
    CHECK (num_nonnulls(product_id, typed_name, typed_deleted_at) = 1),
  ADD CONSTRAINT request_line_typed_parts
    CHECK (typed_name IS NOT NULL OR (typed_strength IS NULL AND typed_form IS NULL));
--> statement-breakpoint
COMMENT ON COLUMN discovery.request_line.typed_name IS
  'Text of a patient. May say something about their health. Deleted after P-69 days.';
--> statement-breakpoint
CREATE INDEX request_line_typed ON discovery.request_line (request_id) WHERE typed_name IS NOT NULL;
--> statement-breakpoint
DROP TRIGGER inv09_request_line ON discovery.request_line;
--> statement-breakpoint
CREATE TRIGGER inv09_request_line BEFORE INSERT OR UPDATE OF product_id ON discovery.request_line
  FOR EACH ROW WHEN (NEW.product_id IS NOT NULL) EXECUTE FUNCTION discovery.line_allowed();
--> statement-breakpoint
-- One patient after the other, so that two requests at the same moment see each other's names.
CREATE FUNCTION discovery.lock_typed_names(patient uuid) RETURNS void LANGUAGE sql AS $$
  SELECT pg_advisory_xact_lock(hashtextextended('discovery.typed_name ' || patient, 0))
$$;
--> statement-breakpoint
CREATE FUNCTION discovery.typed_name_allowed() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  typed  text := concat_ws(' ', NEW.typed_name, NEW.typed_strength, NEW.typed_form);
  -- Digits of all scripts as one.
  plain  text := catalogue.same_letters(typed);
  parent discovery.request%ROWTYPE;
  most   integer;
BEGIN
  SELECT * INTO parent FROM discovery.request r WHERE r.id = NEW.request_id;
  IF NEW.typed_name IS NULL THEN
    -- P-69 is at least 7 days, and no request runs that long. A reservation may still be open.
    IF TG_OP = 'INSERT' OR parent.created_at > now() - interval '7 days' THEN
      RAISE EXCEPTION 'INV-25: this typed name is not old enough to be deleted'
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF catalogue.names_controlled(typed) THEN
    RAISE EXCEPTION 'INV-09 typed name: a medicine with this name cannot be requested'
      USING ERRCODE = 'check_violation';
  END IF;
  -- Only the letters of the three languages: others look the same and would hide a blocked name.
  IF regexp_replace(normalize(regexp_replace(normalize(typed, NFKC),
      '[ءآأؤإئابةتثجحخدذرزسشصضطظعغفقكلمنهوىيپچژڤگکڕڵۆێەیھ٠-٩۰-۹،؛؟٪٫٬\u0640\u064B-\u0652\u0670\u200C\u200D]',
      '', 'g'), NFKD), '[\u0020-\u007E\u0300-\u036Fμ®°·×–—‘’“”]', '', 'g') <> ''
    OR catalogue.comparable(NEW.typed_name) !~ '[^0-9 ]{2}'
    -- A link, an e-mail address or the name of an account.
    OR plain ~ '(@|://|www\.|_|\.(com|net|org|iq|io|me|krd|info|app|link|ly)([^a-z]|$))'
    -- INV-03: a telephone number, however it is divided. "1.200.000" and "100/25/200" are strengths.
    OR length(regexp_replace(plain, '[^0-9]', '', 'g')) >= 10
    OR length(regexp_replace(
      catalogue.same_letters(concat_ws(' ', NEW.typed_name, NEW.typed_form)), '[^0-9]', '', 'g')) >= 7
  THEN
    RAISE EXCEPTION 'FR-REQ-017: this is more than the name of a medicine'
      USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM discovery.request_line l
    WHERE l.request_id = NEW.request_id AND l.id <> NEW.id AND l.typed_name IS NOT NULL
      AND catalogue.comparable(concat_ws(' ', l.typed_name, l.typed_strength, l.typed_form))
        = catalogue.comparable(typed)
  ) THEN
    RAISE EXCEPTION 'FR-REQ-003: the same name is in the request twice'
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM discovery.lock_typed_names(parent.patient_id);
  SELECT (s."values" -> 'P-68')::int INTO most
  FROM admin.parameter_set s ORDER BY s.version DESC LIMIT 1;
  IF (
    SELECT count(*) FROM discovery.request_line l
    JOIN discovery.request r ON r.id = l.request_id
    WHERE r.patient_id = parent.patient_id AND r.created_at > now() - interval '24 hours'
      AND l.product_id IS NULL AND l.id <> NEW.id
  ) >= most THEN
    RAISE EXCEPTION 'P-68: this patient has typed enough names today'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER typed_name
  BEFORE INSERT OR UPDATE OF typed_name, typed_strength, typed_form, typed_deleted_at
  ON discovery.request_line
  FOR EACH ROW WHEN (NEW.product_id IS NULL) EXECUTE FUNCTION discovery.typed_name_allowed();
--> statement-breakpoint
-- INV-25, with its only exception: the text of a typed name is deleted after P-69 days. The trigger
-- above makes sure that it is old enough.
CREATE OR REPLACE FUNCTION discovery.lines_only_in_draft() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  request uuid := CASE WHEN TG_OP = 'INSERT' THEN NEW.request_id ELSE OLD.request_id END;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.typed_name IS NOT NULL AND NEW.typed_name IS NULL AND NEW.typed_deleted_at IS NOT NULL
      AND to_jsonb(NEW) - ARRAY['typed_name', 'typed_strength', 'typed_form', 'typed_deleted_at']
        = to_jsonb(OLD) - ARRAY['typed_name', 'typed_strength', 'typed_form', 'typed_deleted_at']
    THEN
      RETURN NEW;
    END IF;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM discovery.request r WHERE r.id = request AND r.state = 'DRAFT') THEN
    RAISE EXCEPTION 'INV-25: the lines of a submitted request cannot change'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
--> statement-breakpoint
-- An answer says which medicine and how many packs. Until now that was what the patient had asked.
ALTER TABLE discovery.response ADD COLUMN product_id uuid REFERENCES catalogue.product (id);
--> statement-breakpoint
-- As in 0013, and an old answer may get its medicine. The check on positive answers below makes that
-- impossible later on: none is without one, and no other answer may have one.
CREATE OR REPLACE FUNCTION discovery.answer_replaceable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.product_id IS NULL AND NEW.product_id IS NOT NULL
    AND to_jsonb(NEW) - 'product_id' = to_jsonb(OLD) - 'product_id'
  THEN
    RETURN NEW;
  END IF;
  -- Before the lock below: showing locks answers alone, and never waits for the request.
  IF OLD.shown_at IS NULL AND NEW.shown_at IS NOT NULL AND OLD.superseded_at IS NULL
    AND to_jsonb(NEW) - 'shown_at' = to_jsonb(OLD) - 'shown_at'
  THEN
    RETURN NEW;
  END IF;
  IF OLD.superseded_at IS NOT NULL
    OR NEW.superseded_at IS NULL
    OR to_jsonb(NEW) - 'superseded_at' <> to_jsonb(OLD) - 'superseded_at'
  THEN
    RAISE EXCEPTION 'FR-RSP-012: a given answer can only be replaced, and only once'
      USING ERRCODE = 'check_violation';
  END IF;
  -- The same lock as in the application, so that no reservation comes in between.
  PERFORM 1 FROM discovery.request r WHERE r.id = OLD.request_id AND r.state = 'OPEN' FOR UPDATE;
  IF NOT FOUND OR discovery.is_held_at(OLD.request_line_id, OLD.pharmacy_id) THEN
    RAISE EXCEPTION 'INV-07: this answer cannot change now' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
UPDATE discovery.response a SET product_id = l.product_id
FROM discovery.request_line l WHERE l.id = a.request_line_id AND a.status = 'AVAILABLE';
--> statement-breakpoint
ALTER TABLE discovery.response
  DROP CONSTRAINT response_status_check,
  DROP CONSTRAINT response_check,
  DROP CONSTRAINT response_shown_check,
  ADD CONSTRAINT response_status_check
    CHECK (status IN ('AVAILABLE', 'ALTERNATIVE', 'UNLISTED', 'UNAVAILABLE', 'NOT_ASKABLE')),
  -- BR-01: only a positive answer names a medicine and a number of packs.
  ADD CONSTRAINT response_positive_check CHECK (
    (status IN ('AVAILABLE', 'ALTERNATIVE')) = (quantity IS NOT NULL)
    AND (quantity IS NOT NULL) = (product_id IS NOT NULL)),
  ADD CONSTRAINT response_shown_check
    CHECK (shown_at IS NULL OR status IN ('AVAILABLE', 'ALTERNATIVE', 'UNLISTED'));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION discovery.answer_allowed() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  asked discovery.request_line%ROWTYPE;
BEGIN
  SELECT * INTO asked FROM discovery.request_line l WHERE l.id = NEW.request_line_id;
  IF NEW.product_id IS NOT NULL THEN
    PERFORM catalogue.assert_product_allowed(NEW.product_id);
  END IF;
  -- Another brand of a listed medicine waits for groups that a pharmacist has confirmed (DR-06).
  IF (CASE NEW.status
    WHEN 'UNAVAILABLE' THEN true
    WHEN 'AVAILABLE' THEN asked.product_id = NEW.product_id AND asked.quantity = NEW.quantity
    WHEN 'ALTERNATIVE' THEN asked.product_id IS NULL AND NEW.quantity <= asked.quantity
    ELSE asked.product_id IS NULL
  END) IS NOT TRUE
  THEN
    RAISE EXCEPTION 'FR-RSP-014: this answer does not fit what was asked'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
DROP TRIGGER inv09_response ON discovery.response;
--> statement-breakpoint
CREATE TRIGGER inv09_response BEFORE INSERT ON discovery.response
  FOR EACH ROW EXECUTE FUNCTION discovery.answer_allowed();
--> statement-breakpoint
-- As in 0013, and the medicine must be the one that the pharmacy has named (FR-RES-003).
CREATE OR REPLACE FUNCTION reservation.line_matches_response() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM discovery.response a
    JOIN reservation.reservation r ON r.id = NEW.reservation_id
    WHERE a.id = NEW.response_id
      AND a.request_line_id = NEW.request_line_id
      AND a.pharmacy_id = r.pharmacy_id
      AND a.status IN ('AVAILABLE', 'ALTERNATIVE')
      AND a.product_id = NEW.product_id
      AND a.superseded_at IS NULL
      AND a.shown_at IS NOT NULL
      AND a.quantity >= NEW.quantity
  ) THEN
    RAISE EXCEPTION 'INV-27: this pharmacy has not offered this medicine and quantity'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
