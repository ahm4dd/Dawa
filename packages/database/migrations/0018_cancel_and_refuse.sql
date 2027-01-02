-- FR-RES-020, FR-RES-022, FR-RES-023, DR-17: what can go wrong after the medicines were set aside. The
-- pharmacy cannot keep them, the pharmacist does not hand them over, or the patient takes nothing.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO kernel.allowed_transition (entity, from_state, to_state) VALUES
  ('reservation', 'CONFIRMED', 'NOT_DISPENSED');
--> statement-breakpoint
ALTER TABLE reservation.reservation
  -- Who ended it at the pharmacy. Empty if the patient did it, or if the pharmacy had to stop.
  ADD COLUMN ended_by uuid REFERENCES identity.account (id),
  -- Only a kind of reason, never a text about the patient.
  ADD COLUMN refusal_reason text
    CONSTRAINT reservation_refusal_reason_check
    CHECK (refusal_reason IN ('PRESCRIPTION', 'CLINICAL', 'OTHER')),
  DROP CONSTRAINT reservation_cancel_reason_check,
  -- BR-02: PHARMACY_INACTIVE does not count as a broken reservation, the others do.
  ADD CONSTRAINT reservation_cancel_reason_check
    CHECK (cancel_reason IN ('PHARMACY_INACTIVE', 'OUT_OF_STOCK', 'CANNOT_HOLD', 'OTHER')),
  DROP CONSTRAINT reservation_state_check,
  ADD CONSTRAINT reservation_state_check CHECK (state IN (
    'PENDING_CONFIRMATION', 'CONFIRMED', 'COLLECTED', 'DECLINED', 'NOT_DISPENSED',
    'CANCELLED_BY_PATIENT', 'CANCELLED_BY_PHARMACY')),
  DROP CONSTRAINT reservation_confirmed_check,
  ADD CONSTRAINT reservation_confirmed_check CHECK (
    CASE
      WHEN state IN ('PENDING_CONFIRMATION', 'DECLINED') THEN confirmed_at IS NULL
      WHEN state IN ('CONFIRMED', 'COLLECTED', 'NOT_DISPENSED') THEN confirmed_at IS NOT NULL
      ELSE true
    END),
  DROP CONSTRAINT reservation_ended_check,
  ADD CONSTRAINT reservation_ended_check CHECK (
    (state IN ('DECLINED', 'NOT_DISPENSED', 'CANCELLED_BY_PATIENT', 'CANCELLED_BY_PHARMACY'))
      = (ended_at IS NOT NULL)),
  ADD CONSTRAINT reservation_refused_check
    CHECK ((state = 'NOT_DISPENSED') = (refusal_reason IS NOT NULL)),
  -- Whoever works there ends only what was set aside. Before that, they decline it.
  ADD CONSTRAINT reservation_ended_by_check CHECK (
    CASE
      WHEN state = 'NOT_DISPENSED' THEN ended_by IS NOT NULL
      WHEN state = 'CANCELLED_BY_PHARMACY' THEN
        (ended_by IS NULL) = (cancel_reason = 'PHARMACY_INACTIVE')
      WHEN state = 'CANCELLED_BY_PATIENT' THEN true
      ELSE ended_by IS NULL
    END
    AND (ended_by IS NULL OR confirmed_at IS NOT NULL));
--> statement-breakpoint
DROP TRIGGER reservation_release ON reservation.reservation;
--> statement-breakpoint
CREATE TRIGGER reservation_release AFTER UPDATE OF state ON reservation.reservation
  FOR EACH ROW WHEN (
    NEW.state IN ('DECLINED', 'NOT_DISPENSED', 'CANCELLED_BY_PATIENT', 'CANCELLED_BY_PHARMACY'))
  EXECUTE FUNCTION reservation.release_lines();
--> statement-breakpoint
-- As in 0005, and with `ended_by`.
CREATE OR REPLACE FUNCTION reservation.step_by_member() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state = 'CONFIRMED' THEN
    PERFORM pharmacy.require_member(NEW.confirmed_by, NEW.pharmacy_id);
  ELSIF NEW.state = 'DECLINED' THEN
    PERFORM pharmacy.require_member(NEW.declined_by, NEW.pharmacy_id);
  ELSIF NEW.state = 'COLLECTED' THEN
    PERFORM pharmacy.require_member(NEW.collected_by, NEW.pharmacy_id);
  ELSIF NEW.ended_by IS NOT NULL THEN
    PERFORM pharmacy.require_member(NEW.ended_by, NEW.pharmacy_id);
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
-- As in 0013. A hold lives longer than the time to answer, so also whoever cancels it afterwards no
-- longer offers the medicine (FR-RES-009, FR-RES-020). A pharmacy that had to stop answers nothing.
CREATE OR REPLACE FUNCTION discovery.answered_in_time() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM discovery.broadcast b
    WHERE b.request_id = NEW.request_id AND b.pharmacy_id = NEW.pharmacy_id
      AND b.answer_until <= now()
  ) AND NOT (
    NEW.status = 'UNAVAILABLE' AND EXISTS (
      SELECT 1
      FROM reservation.reservation v
      JOIN reservation.reservation_line l ON l.reservation_id = v.id
      WHERE l.request_line_id = NEW.request_line_id AND v.pharmacy_id = NEW.pharmacy_id
        AND (v.state = 'DECLINED'
          OR (v.state = 'CANCELLED_BY_PHARMACY' AND v.cancel_reason <> 'PHARMACY_INACTIVE'))
    )
  ) THEN
    RAISE EXCEPTION 'NFR-PERF-06: the time to answer is over' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
