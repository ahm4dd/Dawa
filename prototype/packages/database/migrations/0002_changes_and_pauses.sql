-- Closing, cancelling, declining, changing an answer and pausing. No new table.
INSERT INTO kernel.allowed_transition (entity, from_state, to_state) VALUES
  ('request', 'OPEN', 'CLOSED'),
  ('request', 'SATISFIED', 'OPEN'),
  ('reservation', 'PENDING_CONFIRMATION', 'DECLINED'),
  ('reservation', 'PENDING_CONFIRMATION', 'CANCELLED_BY_PATIENT'),
  ('reservation', 'CONFIRMED', 'CANCELLED_BY_PATIENT');
--> statement-breakpoint
ALTER TABLE discovery.request
  DROP CONSTRAINT request_state_check,
  ADD CONSTRAINT request_state_check CHECK (state IN ('DRAFT', 'OPEN', 'SATISFIED', 'CLOSED'));
--> statement-breakpoint
-- 0001 let PostgreSQL name its checks: "reservation_check" is the one on confirmed_at.
ALTER TABLE reservation.reservation
  ADD COLUMN ended_at timestamptz,
  ADD COLUMN decline_reason text
    CONSTRAINT reservation_decline_reason_check
    CHECK (decline_reason IN ('OUT_OF_STOCK', 'CANNOT_HOLD', 'OTHER')),
  DROP CONSTRAINT reservation_state_check,
  ADD CONSTRAINT reservation_state_check CHECK (
    state IN ('PENDING_CONFIRMATION', 'CONFIRMED', 'COLLECTED', 'DECLINED', 'CANCELLED_BY_PATIENT')
  ),
  DROP CONSTRAINT reservation_check,
  -- A patient can cancel before and after the confirmation, so there both are right.
  ADD CONSTRAINT reservation_confirmed_check CHECK (
    CASE
      WHEN state IN ('PENDING_CONFIRMATION', 'DECLINED') THEN confirmed_at IS NULL
      WHEN state IN ('CONFIRMED', 'COLLECTED') THEN confirmed_at IS NOT NULL
      ELSE true
    END
  ),
  ADD CONSTRAINT reservation_ended_check
    CHECK ((state IN ('DECLINED', 'CANCELLED_BY_PATIENT')) = (ended_at IS NOT NULL)),
  ADD CONSTRAINT reservation_declined_check
    CHECK ((state = 'DECLINED') = (decline_reason IS NOT NULL));
--> statement-breakpoint
-- INV-04: a reservation that ends without collection gives its medicines free.
CREATE FUNCTION reservation.release_lines() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE reservation.reservation_line SET holds_line = false WHERE reservation_id = NEW.id;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER reservation_release AFTER UPDATE OF state ON reservation.reservation
  FOR EACH ROW WHEN (NEW.state IN ('DECLINED', 'CANCELLED_BY_PATIENT'))
  EXECUTE FUNCTION reservation.release_lines();
--> statement-breakpoint
-- INV-07 and FR-RSP-012: an answer is replaced only while the request is open and this
-- pharmacy holds nothing for it. The old answer stays as it was, with the time it ended.
CREATE FUNCTION discovery.answer_replaceable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.superseded_at IS NOT NULL
    OR NEW.superseded_at IS NULL
    OR (NEW.id, NEW.request_id, NEW.request_line_id, NEW.pharmacy_id, NEW.status, NEW.created_at)
      IS DISTINCT FROM
      (OLD.id, OLD.request_id, OLD.request_line_id, OLD.pharmacy_id, OLD.status, OLD.created_at)
    OR NEW.quantity IS DISTINCT FROM OLD.quantity
  THEN
    RAISE EXCEPTION 'FR-RSP-012: a given answer can only be replaced, and only once'
      USING ERRCODE = 'check_violation';
  END IF;
  -- The same lock as in the application, so that no reservation comes in between.
  PERFORM 1 FROM discovery.request r WHERE r.id = OLD.request_id AND r.state = 'OPEN' FOR UPDATE;
  IF NOT FOUND OR EXISTS (
    SELECT 1
    FROM reservation.reservation_line l
    JOIN reservation.reservation r ON r.id = l.reservation_id
    WHERE l.request_line_id = OLD.request_line_id AND l.holds_line
      AND r.pharmacy_id = OLD.pharmacy_id
  ) THEN
    RAISE EXCEPTION 'INV-07: this answer cannot change now' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER response_replaceable BEFORE UPDATE ON discovery.response
  FOR EACH ROW EXECUTE FUNCTION discovery.answer_replaceable();
--> statement-breakpoint
-- FR-PHA-020: paused_at without paused_until means "until resumed". Nothing runs when a
-- pause ends: whoever reads it compares the time.
-- Pharmacies that already exist get empty details. The demo fills them at its next start.
ALTER TABLE pharmacy.pharmacy
  ADD COLUMN paused_at    timestamptz,
  ADD COLUMN paused_until timestamptz,
  ADD COLUMN address_ckb  text NOT NULL DEFAULT '',
  ADD COLUMN address_ar   text NOT NULL DEFAULT '',
  ADD COLUMN address_en   text NOT NULL DEFAULT '',
  -- Asia/Baghdad, the same every day. Closing before opening means after midnight.
  ADD COLUMN opens_at     time NOT NULL DEFAULT '00:00',
  ADD COLUMN closes_at    time NOT NULL DEFAULT '00:00',
  ADD COLUMN phone        text NOT NULL DEFAULT '',
  ADD CONSTRAINT pharmacy_pause_check
    CHECK (paused_until IS NULL OR (paused_at IS NOT NULL AND paused_until > paused_at));
--> statement-breakpoint
ALTER TABLE pharmacy.pharmacy
  ALTER COLUMN address_ckb DROP DEFAULT,
  ALTER COLUMN address_ar  DROP DEFAULT,
  ALTER COLUMN address_en  DROP DEFAULT,
  ALTER COLUMN opens_at    DROP DEFAULT,
  ALTER COLUMN closes_at   DROP DEFAULT,
  ALTER COLUMN phone       DROP DEFAULT;
--> statement-breakpoint
-- FR-CAT-010: how people write the medicine in Kurdish and Arabic. Drafts, for searching only.
ALTER TABLE catalogue.product
  ADD COLUMN search_ckb text[] NOT NULL DEFAULT '{}',
  ADD COLUMN search_ar  text[] NOT NULL DEFAULT '{}';
