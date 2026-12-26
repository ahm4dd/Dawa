-- INV-18, INV-21 and the licence part of INV-01 and INV-28: only a pharmacy that a person has checked,
-- and whose licence has not ended, takes part. Nothing here depends on a timer.
INSERT INTO kernel.allowed_transition (entity, from_state, to_state) VALUES
  ('pharmacy', 'PENDING', 'VERIFIED'),
  ('pharmacy', 'PENDING', 'REJECTED'),
  ('pharmacy', 'VERIFIED', 'SUSPENDED'),
  ('pharmacy', 'SUSPENDED', 'VERIFIED'),
  ('pharmacy', 'VERIFIED', 'DEACTIVATED'),
  ('pharmacy', 'SUSPENDED', 'DEACTIVATED'),
  ('reservation', 'PENDING_CONFIRMATION', 'CANCELLED_BY_PHARMACY'),
  ('reservation', 'CONFIRMED', 'CANCELLED_BY_PHARMACY');
--> statement-breakpoint
ALTER TABLE pharmacy.pharmacy
  ADD COLUMN state text NOT NULL DEFAULT 'PENDING'
    CONSTRAINT pharmacy_state_check
    CHECK (state IN ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED', 'DEACTIVATED')),
  -- A code, so that everybody reads it in their language and nobody writes about people here.
  ADD COLUMN state_reason text
    CONSTRAINT pharmacy_state_reason_check
    CHECK (state_reason IN ('LICENCE_EXPIRED', 'LICENCE_PROBLEM', 'OWNER_REQUEST', 'SAFETY', 'OTHER')),
  -- From the paper. The authors keep no copy of it (SRS F.4).
  ADD COLUMN licence_no         text,
  ADD COLUMN licence_authority  text,
  -- The last day on which it is valid, in Asia/Baghdad (INV-22).
  ADD COLUMN licence_expires_on date,
  -- The same number typed on another keyboard: digits, letters and signs are made equal.
  ADD COLUMN licence_no_norm    text GENERATED ALWAYS AS (
    translate(
      upper(licence_no),
      '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹يىك' || E' -–/._\u00A0\u200B\u200C\u0640',
      '01234567890123456789ییک'
    )
  ) STORED,
  -- The administrator who is named for the last decision, for example after reading the paper.
  -- The command that writes this cannot prove who runs it. Empty if the clock has decided.
  ADD COLUMN decided_by uuid REFERENCES identity.account (id),
  ADD CONSTRAINT pharmacy_reason_needed_check
    CHECK ((state IN ('REJECTED', 'SUSPENDED')) = (state_reason IS NOT NULL)),
  ADD CONSTRAINT pharmacy_licence_whole_check
    CHECK (num_nonnulls(licence_no, licence_authority, licence_expires_on) IN (0, 3)),
  ADD CONSTRAINT pharmacy_licence_text_check
    CHECK (licence_no_norm <> '' AND btrim(licence_authority) <> ''),
  ADD CONSTRAINT pharmacy_verified_with_licence_check
    CHECK (state <> 'VERIFIED' OR licence_no IS NOT NULL);
--> statement-breakpoint
CREATE UNIQUE INDEX inv18_one_licence ON pharmacy.pharmacy (licence_no_norm)
  WHERE state NOT IN ('REJECTED', 'DEACTIVATED');
--> statement-breakpoint
CREATE TRIGGER pharmacy_transition BEFORE UPDATE OF state ON pharmacy.pharmacy
  FOR EACH ROW EXECUTE FUNCTION kernel.check_transition('pharmacy');
--> statement-breakpoint
CREATE FUNCTION pharmacy.today() RETURNS date LANGUAGE sql STABLE AS $$
  SELECT (now() AT TIME ZONE 'Asia/Baghdad')::date
$$;
--> statement-breakpoint
-- The one definition of "takes part". It gets the row and not an ID, so that whoever has waited
-- for a lock judges the row as it is now, and not as it was before.
CREATE FUNCTION pharmacy.is_active(p pharmacy.pharmacy) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT p.state = 'VERIFIED' AND p.licence_expires_on >= pharmacy.today()
$$;
--> statement-breakpoint
CREATE FUNCTION pharmacy.licence_rules() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  other_licence boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.state <> 'PENDING' THEN
      RAISE EXCEPTION 'INV-21: a new pharmacy has to be checked first' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  other_licence := (NEW.licence_no, NEW.licence_authority, NEW.licence_expires_on)
    IS DISTINCT FROM (OLD.licence_no, OLD.licence_authority, OLD.licence_expires_on);
  -- Only the command after which a person has read the new paper sets this (SAD §10.3).
  IF other_licence AND coalesce(current_setting('dawa.licence_checked', true), '') <> 'yes' THEN
    RAISE EXCEPTION 'INV-18: a licence changes only after a new check' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.state = 'VERIFIED' AND (other_licence OR OLD.state <> 'VERIFIED')
    AND NEW.licence_expires_on < pharmacy.today()
  THEN
    RAISE EXCEPTION 'INV-21: this licence has ended' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER pharmacy_licence BEFORE INSERT OR UPDATE ON pharmacy.pharmacy
  FOR EACH ROW EXECUTE FUNCTION pharmacy.licence_rules();
--> statement-breakpoint
-- FOR SHARE makes a suspension wait. The lock of a foreign key would not.
CREATE FUNCTION pharmacy.require_active() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM pharmacy.pharmacy p
  WHERE p.id = NEW.pharmacy_id AND pharmacy.is_active(p) FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION '%: this pharmacy does not take part', TG_ARGV[0] USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER broadcast_to_active BEFORE INSERT ON discovery.broadcast
  FOR EACH ROW EXECUTE FUNCTION pharmacy.require_active('INV-01');
--> statement-breakpoint
CREATE TRIGGER response_by_active BEFORE INSERT ON discovery.response
  FOR EACH ROW EXECUTE FUNCTION pharmacy.require_active('INV-21');
--> statement-breakpoint
CREATE TRIGGER reservation_at_active BEFORE INSERT ON reservation.reservation
  FOR EACH ROW EXECUTE FUNCTION pharmacy.require_active('INV-28');
--> statement-breakpoint
CREATE TRIGGER reservation_served_by_active BEFORE UPDATE OF state ON reservation.reservation
  FOR EACH ROW WHEN (NEW.state IN ('CONFIRMED', 'COLLECTED'))
  EXECUTE FUNCTION pharmacy.require_active('INV-21');
--> statement-breakpoint
ALTER TABLE reservation.reservation
  -- Until issue 55 a pharmacy cannot cancel by itself. BR-02 does not count this one as broken.
  ADD COLUMN cancel_reason text
    CONSTRAINT reservation_cancel_reason_check CHECK (cancel_reason IN ('PHARMACY_INACTIVE')),
  DROP CONSTRAINT reservation_state_check,
  ADD CONSTRAINT reservation_state_check CHECK (state IN (
    'PENDING_CONFIRMATION', 'CONFIRMED', 'COLLECTED',
    'DECLINED', 'CANCELLED_BY_PATIENT', 'CANCELLED_BY_PHARMACY')),
  DROP CONSTRAINT reservation_ended_check,
  ADD CONSTRAINT reservation_ended_check CHECK (
    (state IN ('DECLINED', 'CANCELLED_BY_PATIENT', 'CANCELLED_BY_PHARMACY')) = (ended_at IS NOT NULL)),
  ADD CONSTRAINT reservation_cancelled_check
    CHECK ((state = 'CANCELLED_BY_PHARMACY') = (cancel_reason IS NOT NULL));
--> statement-breakpoint
DROP TRIGGER reservation_release ON reservation.reservation;
--> statement-breakpoint
CREATE TRIGGER reservation_release AFTER UPDATE OF state ON reservation.reservation
  FOR EACH ROW WHEN (NEW.state IN ('DECLINED', 'CANCELLED_BY_PATIENT', 'CANCELLED_BY_PHARMACY'))
  EXECUTE FUNCTION reservation.release_lines();
--> statement-breakpoint
-- INV-21: nobody is sent to a pharmacy that has left. A reservation that was made at the last moment
-- makes the whole transaction start again: its code means "try again" (SAD §10.5).
CREATE FUNCTION reservation.none_left_behind() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM reservation.reservation r
    WHERE r.pharmacy_id = NEW.id AND r.state IN ('PENDING_CONFIRMATION', 'CONFIRMED')
  ) THEN
    RAISE EXCEPTION 'INV-21: this pharmacy still has reservations' USING ERRCODE = 'serialization_failure';
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER pharmacy_left AFTER UPDATE OF state ON pharmacy.pharmacy
  FOR EACH ROW WHEN (NEW.state IN ('SUSPENDED', 'DEACTIVATED'))
  EXECUTE FUNCTION reservation.none_left_behind();
--> statement-breakpoint
DROP TRIGGER pharmacy_audit ON pharmacy.pharmacy;
--> statement-breakpoint
CREATE TRIGGER pharmacy_audit AFTER INSERT OR UPDATE OR DELETE ON pharmacy.pharmacy
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'pharmacy', 'person', 'number', 'state', 'state_reason', 'licence_no', 'licence_authority',
    'licence_expires_on', 'decided_by', 'paused_at', 'paused_until', 'address_ckb', 'address_ar',
    'address_en', 'opens_at', 'closes_at', 'phone');
--> statement-breakpoint
DROP TRIGGER reservation_audit ON reservation.reservation;
--> statement-breakpoint
CREATE TRIGGER reservation_audit AFTER INSERT OR DELETE OR UPDATE OF state ON reservation.reservation
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'reservation', 'person', 'state', 'request_id', 'pharmacy_id', 'decline_reason', 'cancel_reason');
