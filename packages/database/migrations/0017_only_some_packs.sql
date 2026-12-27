-- A pharmacy can say that it has only some of the packs (FR-RSP-002).
-- `PARTIAL` is a positive answer (BR-01) for a medicine of the list, with at least one pack and fewer
-- than the patient asked for. A typed name does not need it: `ALTERNATIVE` already says how many.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE discovery.response
  DROP CONSTRAINT response_status_check,
  DROP CONSTRAINT response_positive_check,
  DROP CONSTRAINT response_shown_check,
  ADD CONSTRAINT response_status_check CHECK (
    status IN ('AVAILABLE', 'PARTIAL', 'ALTERNATIVE', 'UNLISTED', 'UNAVAILABLE', 'NOT_ASKABLE')),
  -- BR-01: only a positive answer names a medicine and a number of packs.
  ADD CONSTRAINT response_positive_check CHECK (
    (status IN ('AVAILABLE', 'PARTIAL', 'ALTERNATIVE')) = (quantity IS NOT NULL)
    AND (quantity IS NOT NULL) = (product_id IS NOT NULL)),
  ADD CONSTRAINT response_shown_check CHECK (
    shown_at IS NULL OR status IN ('AVAILABLE', 'PARTIAL', 'ALTERNATIVE', 'UNLISTED'));
--> statement-breakpoint
-- As in 0016, and with PARTIAL.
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
    WHEN 'PARTIAL' THEN asked.product_id = NEW.product_id AND NEW.quantity < asked.quantity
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
-- As in 0016, and with PARTIAL. The quantity is the limit of what can be reserved (INV-05).
CREATE OR REPLACE FUNCTION reservation.line_matches_response() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM discovery.response a
    JOIN reservation.reservation r ON r.id = NEW.reservation_id
    WHERE a.id = NEW.response_id
      AND a.request_line_id = NEW.request_line_id
      AND a.pharmacy_id = r.pharmacy_id
      AND a.status IN ('AVAILABLE', 'PARTIAL', 'ALTERNATIVE')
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
