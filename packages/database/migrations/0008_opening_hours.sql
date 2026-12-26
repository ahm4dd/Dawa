-- FR-PHA-015 to 017: hours for every weekday, holidays, other hours on one date, and night duty.
-- closes_at at or before opens_at means the next day, and equal means 24 hours. Every row belongs to
-- the date on which it starts, so a holiday does not end the shift that began the evening before.
CREATE TABLE pharmacy.opening_interval (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id uuid NOT NULL REFERENCES pharmacy.pharmacy (id),
  -- As in ISO 8601: 1 is Monday, 7 is Sunday.
  weekday     smallint NOT NULL CONSTRAINT opening_interval_weekday_check CHECK (weekday BETWEEN 1 AND 7),
  opens_at    time NOT NULL,
  closes_at   time NOT NULL,
  CONSTRAINT opening_interval_once UNIQUE (pharmacy_id, weekday, opens_at)
);
--> statement-breakpoint
CREATE TABLE pharmacy.schedule_exception (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id uuid NOT NULL REFERENCES pharmacy.pharmacy (id),
  -- In Asia/Baghdad (INV-22).
  day         date NOT NULL,
  -- CLOSED and SPECIAL take the place of the weekly hours. DUTY comes on top of everything.
  kind        text NOT NULL CONSTRAINT schedule_exception_kind_check CHECK (kind IN ('CLOSED', 'SPECIAL', 'DUTY')),
  opens_at    time,
  closes_at   time,
  CONSTRAINT schedule_exception_times_check
    CHECK (num_nonnulls(opens_at, closes_at) = CASE kind WHEN 'CLOSED' THEN 0 ELSE 2 END),
  CONSTRAINT schedule_exception_once UNIQUE NULLS NOT DISTINCT (pharmacy_id, day, kind, opens_at)
);
--> statement-breakpoint
-- Until now one pair of times was shown for every day, and did not decide anything. The invented
-- pharmacies of the demo stay possible to ask at any time.
INSERT INTO pharmacy.opening_interval (pharmacy_id, weekday, opens_at, closes_at)
SELECT p.id, d.weekday,
  CASE WHEN p.licence_no LIKE 'DEMO-%' THEN '00:00' ELSE p.opens_at END,
  CASE WHEN p.licence_no LIKE 'DEMO-%' THEN '00:00' ELSE p.closes_at END
FROM pharmacy.pharmacy p CROSS JOIN generate_series(1, 7) AS d (weekday);
--> statement-breakpoint
DROP TRIGGER pharmacy_audit ON pharmacy.pharmacy;
--> statement-breakpoint
ALTER TABLE pharmacy.pharmacy
  DROP COLUMN opens_at,
  DROP COLUMN closes_at,
  -- Who has changed the hours last. The rows below cannot say it, because some of them are deleted.
  ADD COLUMN hours_changed_by uuid REFERENCES identity.account (id),
  ADD COLUMN hours_changed_at timestamptz;
--> statement-breakpoint
CREATE TRIGGER pharmacy_audit AFTER INSERT OR UPDATE OR DELETE ON pharmacy.pharmacy
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'pharmacy', 'person', 'number', 'state', 'state_reason', 'licence_no', 'licence_authority',
    'licence_expires_on', 'decided_by', 'paused_at', 'paused_until', 'address_ckb', 'address_ar',
    'address_en', 'phone', 'hours_changed_by', 'hours_changed_at');
--> statement-breakpoint
CREATE TRIGGER opening_interval_audit AFTER INSERT OR UPDATE OR DELETE ON pharmacy.opening_interval
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'opening_interval', 'person', 'pharmacy_id', 'weekday', 'opens_at', 'closes_at');
--> statement-breakpoint
CREATE TRIGGER schedule_exception_audit AFTER INSERT OR UPDATE OR DELETE ON pharmacy.schedule_exception
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'schedule_exception', 'person', 'pharmacy_id', 'day', 'kind', 'opens_at', 'closes_at');
--> statement-breakpoint
-- Whoever asks or reserves holds the pharmacy FOR SHARE. So its hours cannot change under them, no
-- matter who writes here. The lock of a foreign key would not wait, and a DELETE takes none.
CREATE FUNCTION pharmacy.hours_wait() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.pharmacy_id <> OLD.pharmacy_id THEN
    RAISE EXCEPTION 'Hours stay with their pharmacy' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM 1 FROM pharmacy.pharmacy p
  WHERE p.id = CASE TG_OP WHEN 'DELETE' THEN OLD.pharmacy_id ELSE NEW.pharmacy_id END
  FOR NO KEY UPDATE;
  RETURN CASE TG_OP WHEN 'DELETE' THEN OLD ELSE NEW END;
END $$;
--> statement-breakpoint
CREATE TRIGGER opening_interval_wait BEFORE INSERT OR UPDATE OR DELETE ON pharmacy.opening_interval
  FOR EACH ROW EXECUTE FUNCTION pharmacy.hours_wait();
--> statement-breakpoint
CREATE TRIGGER schedule_exception_wait BEFORE INSERT OR UPDATE OR DELETE ON pharmacy.schedule_exception
  FOR EACH ROW EXECUTE FUNCTION pharmacy.hours_wait();
--> statement-breakpoint
-- The one place that knows the calendar (SAD §16.3): when is this pharmacy open? Periods that touch
-- or overlap become one. No period is longer than a day, so it is enough to begin a day earlier.
CREATE FUNCTION pharmacy.open_times(pharmacy uuid, during tstzrange) RETURNS tstzmultirange
LANGUAGE sql STABLE AS $$
  SELECT coalesce(range_agg(tstzrange(
      (date.day + hours.opens_at) AT TIME ZONE 'Asia/Baghdad',
      (date.day + hours.closes_at
        + CASE WHEN hours.closes_at <= hours.opens_at THEN interval '1 day' ELSE interval '0' END
      ) AT TIME ZONE 'Asia/Baghdad'
    )), '{}'::tstzmultirange) * tstzmultirange(during)
  FROM (
    SELECT each::date AS day FROM generate_series(
      (lower(during) AT TIME ZONE 'Asia/Baghdad')::date - 1,
      (upper(during) AT TIME ZONE 'Asia/Baghdad')::date,
      interval '1 day') AS each
  ) AS date
  CROSS JOIN LATERAL (
    SELECT w.opens_at, w.closes_at FROM pharmacy.opening_interval w
    WHERE w.pharmacy_id = open_times.pharmacy AND w.weekday = extract(isodow FROM date.day)
      AND NOT EXISTS (
        SELECT 1 FROM pharmacy.schedule_exception e
        WHERE e.pharmacy_id = open_times.pharmacy AND e.day = date.day AND e.kind <> 'DUTY')
    UNION ALL
    SELECT s.opens_at, s.closes_at FROM pharmacy.schedule_exception s
    WHERE s.pharmacy_id = open_times.pharmacy AND s.day = date.day AND (
      s.kind = 'DUTY' OR s.kind = 'SPECIAL' AND NOT EXISTS (
        SELECT 1 FROM pharmacy.schedule_exception c
        WHERE c.pharmacy_id = open_times.pharmacy AND c.day = date.day AND c.kind = 'CLOSED'))
  ) AS hours
$$;
--> statement-breakpoint
CREATE FUNCTION pharmacy.is_open(pharmacy uuid, at timestamptz) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT pharmacy.open_times(is_open.pharmacy, tstzrange(at, at, '[]')) @> at
$$;
--> statement-breakpoint
-- After pharmacy.require_active, whose name comes first. That one has locked the pharmacy, and this
-- statement begins after the wait, so it sees the hours as they are now. A pharmacy without hours is
-- never open.
CREATE FUNCTION pharmacy.require_open() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF pharmacy.is_open(NEW.pharmacy_id, now()) IS NOT TRUE THEN
    RAISE EXCEPTION '%: this pharmacy is closed now', TG_ARGV[0] USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER broadcast_to_open BEFORE INSERT ON discovery.broadcast
  FOR EACH ROW EXECUTE FUNCTION pharmacy.require_open('INV-01');
--> statement-breakpoint
CREATE TRIGGER reservation_at_open BEFORE INSERT ON reservation.reservation
  FOR EACH ROW EXECUTE FUNCTION pharmacy.require_open('FR-RSP-025');
