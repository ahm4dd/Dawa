-- FR-CAT-021, ADR-0026, issue 239: administrators look at the names that patients have typed. They
-- block a forbidden one that the filter has missed, or say that nothing is to do.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
-- A blocked name comes from the national list, from an administrator, or from both. The import of the
-- list knows only its own, and must not allow again what an administrator has blocked (INV-09).
ALTER TABLE catalogue.controlled_name
  ADD COLUMN official   boolean NOT NULL DEFAULT false,
  -- As the administrator has written it. The key has simplified letters.
  ADD COLUMN written    text CHECK (char_length(written) BETWEEN 3 AND 80),
  ADD COLUMN added_at   timestamptz,
  ADD COLUMN added_by   uuid REFERENCES identity.account (id),
  ADD COLUMN removed_at timestamptz,
  ADD COLUMN removed_by uuid REFERENCES identity.account (id),
  ADD CONSTRAINT controlled_name_added
    CHECK (num_nonnulls(written, added_at, added_by) IN (0, 3)),
  ADD CONSTRAINT controlled_name_removed
    CHECK (num_nonnulls(removed_at, removed_by) IN (0, 2)
      AND (removed_at IS NULL OR added_at IS NOT NULL));
--> statement-breakpoint
UPDATE catalogue.controlled_name SET official = true;
--> statement-breakpoint
ALTER TABLE catalogue.controlled_name
  ADD COLUMN in_force boolean NOT NULL
    GENERATED ALWAYS AS (official OR (added_at IS NOT NULL AND removed_at IS NULL)) STORED;
--> statement-breakpoint
-- As in 0016, and only what is in force.
CREATE OR REPLACE FUNCTION catalogue.names_controlled(typed text) RETURNS boolean
LANGUAGE sql STABLE AS $$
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
      SELECT 1 FROM catalogue.controlled_name c
      WHERE c.in_force AND c.joined IN (SELECT t.name FROM together t))
    OR EXISTS (
      SELECT 1 FROM catalogue.controlled_name c
      JOIN (SELECT DISTINCT unnest(w.words) AS word FROM written w) t
        ON starts_with(t.word, c.joined)
      WHERE c.in_force AND char_length(c.joined) >= 5)
$$;
--> statement-breakpoint
-- Somebody has looked at this typed name, and nothing is to do. It goes with the line.
ALTER TABLE discovery.request_line
  ADD COLUMN typed_checked_at timestamptz,
  ADD COLUMN typed_checked_by uuid REFERENCES identity.account (id),
  ADD CONSTRAINT request_line_checked
    CHECK (num_nonnulls(typed_checked_at, typed_checked_by) IN (0, 2)
      AND (typed_checked_at IS NULL OR product_id IS NULL));
--> statement-breakpoint
-- INV-25, as in 0016. The mark above changes nothing of what was asked.
CREATE OR REPLACE FUNCTION discovery.lines_only_in_draft() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  request uuid := CASE WHEN TG_OP = 'INSERT' THEN NEW.request_id ELSE OLD.request_id END;
  text_of constant text[] := ARRAY['typed_name', 'typed_strength', 'typed_form', 'typed_deleted_at'];
  mark_of constant text[] := ARRAY['typed_checked_at', 'typed_checked_by'];
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.typed_name IS NOT NULL AND NEW.typed_name IS NULL AND NEW.typed_deleted_at IS NOT NULL
      AND to_jsonb(NEW) - text_of = to_jsonb(OLD) - text_of
    THEN
      RETURN NEW;
    END IF;
    IF OLD.typed_name IS NOT NULL AND NEW.typed_checked_at IS NOT NULL
      AND to_jsonb(NEW) - mark_of = to_jsonb(OLD) - mark_of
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
