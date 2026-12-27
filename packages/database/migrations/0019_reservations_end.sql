-- FR-RES-010, FR-RES-014, FR-RES-015, NFR-PERF-06, INV-06: the two deadlines of a reservation count now.
-- Nothing is set aside after `confirm_by`, and nothing is handed over after `expires_at`.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO admin.parameter (id, standard, least, most, unit, mode) VALUES
  ('P-44', 20, 5, 60, 'min', 'FIXED');
--> statement-breakpoint
SELECT admin.add_parameters('0019');
--> statement-breakpoint
-- The rule of Appendix B: a reminder comes after the medicines were set aside. A function of its own,
-- because `check_parameter_set` cannot ask for a parameter that older versions do not have.
CREATE FUNCTION admin.check_reminder() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (NEW."values" -> 'P-44')::int >= (NEW."values" -> 'P-04')::int THEN
    RAISE EXCEPTION 'FR-ADM-020: these values do not fit together: P-44 < P-04'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'parameters_fit_together';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
-- By its name it runs after `check_values`, which makes sure that both are whole numbers.
CREATE TRIGGER check_values_reminder BEFORE INSERT ON admin.parameter_set
  FOR EACH ROW EXECUTE FUNCTION admin.check_reminder();
--> statement-breakpoint
INSERT INTO kernel.allowed_transition (entity, from_state, to_state) VALUES
  ('reservation', 'PENDING_CONFIRMATION', 'LAPSED'),
  ('reservation', 'CONFIRMED', 'EXPIRED');
--> statement-breakpoint
ALTER TABLE reservation.reservation
  -- When the patient is reminded, fixed together with `expires_at` (INV-06).
  ADD COLUMN remind_at timestamptz,
  DROP CONSTRAINT reservation_state_check,
  ADD CONSTRAINT reservation_state_check CHECK (state IN (
    'PENDING_CONFIRMATION', 'CONFIRMED', 'COLLECTED', 'DECLINED', 'LAPSED', 'EXPIRED',
    'NOT_DISPENSED', 'CANCELLED_BY_PATIENT', 'CANCELLED_BY_PHARMACY')),
  DROP CONSTRAINT reservation_confirmed_check,
  ADD CONSTRAINT reservation_confirmed_check CHECK (
    CASE
      WHEN state IN ('PENDING_CONFIRMATION', 'DECLINED', 'LAPSED') THEN confirmed_at IS NULL
      WHEN state IN ('CONFIRMED', 'COLLECTED', 'NOT_DISPENSED', 'EXPIRED')
        THEN confirmed_at IS NOT NULL
      ELSE true
    END),
  DROP CONSTRAINT reservation_ended_check,
  ADD CONSTRAINT reservation_ended_check CHECK (
    (state NOT IN ('PENDING_CONFIRMATION', 'CONFIRMED', 'COLLECTED')) = (ended_at IS NOT NULL));
--> statement-breakpoint
UPDATE reservation.reservation SET remind_at = expires_at - interval '20 minutes'
WHERE expires_at IS NOT NULL;
--> statement-breakpoint
ALTER TABLE reservation.reservation
  ADD CONSTRAINT reservation_reminder_check CHECK (
    (remind_at IS NULL) = (expires_at IS NULL) AND remind_at < expires_at);
--> statement-breakpoint
DROP TRIGGER reservation_release ON reservation.reservation;
--> statement-breakpoint
CREATE TRIGGER reservation_release AFTER UPDATE OF state ON reservation.reservation
  FOR EACH ROW WHEN (NEW.state NOT IN ('PENDING_CONFIRMATION', 'CONFIRMED', 'COLLECTED'))
  EXECUTE FUNCTION reservation.release_lines();
--> statement-breakpoint
-- For the clock, which looks for them every few seconds.
CREATE INDEX reservation_to_set_aside ON reservation.reservation (confirm_by)
  WHERE state = 'PENDING_CONFIRMATION';
--> statement-breakpoint
CREATE INDEX reservation_to_collect ON reservation.reservation (expires_at)
  WHERE state = 'CONFIRMED';
--> statement-breakpoint
-- When it ends by itself, if nobody does anything. Null once it is over.
CREATE FUNCTION reservation.ends_at(r reservation.reservation) RETURNS timestamptz
LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE r.state WHEN 'PENDING_CONFIRMATION' THEN r.confirm_by WHEN 'CONFIRMED' THEN r.expires_at END
$$;
--> statement-breakpoint
-- NFR-PERF-06: whatever comes after the time can only end it, and the time alone never ends it early.
CREATE FUNCTION reservation.moved_in_time() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state IN ('LAPSED', 'EXPIRED') THEN
    IF reservation.ends_at(OLD) > now() THEN
      RAISE EXCEPTION 'INV-08: this reservation still has time' USING ERRCODE = 'check_violation';
    END IF;
    -- As if somebody had been there at that moment. Another prefix than below: nobody who is late
    -- causes this, only a mistake in the program.
    IF date_trunc('milliseconds', NEW.ended_at)
      IS DISTINCT FROM date_trunc('milliseconds', reservation.ends_at(OLD)) THEN
      RAISE EXCEPTION 'INV-06: a reservation ends at its own time' USING ERRCODE = 'check_violation';
    END IF;
  ELSIF reservation.ends_at(OLD) <= now() THEN
    RAISE EXCEPTION 'NFR-PERF-06: the time of this reservation is over' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER reservation_in_time BEFORE UPDATE OF state ON reservation.reservation
  FOR EACH ROW WHEN (NEW.state <> OLD.state) EXECUTE FUNCTION reservation.moved_in_time();
