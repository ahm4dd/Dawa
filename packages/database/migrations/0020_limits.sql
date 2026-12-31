-- FR-ABU-001 to 004, FR-ABU-020, FR-RES-012, FR-RES-016, INV-29: limits against misuse. The rules are in
-- packages/abuse-policy, because the study of what a prober can learn uses them too (ADR-0017). The
-- database makes sure that no two commands of one patient pass at the same moment.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO admin.parameter (id, standard, least, most, unit, mode) VALUES
  ('P-06', 5, 1, 20, 'count', 'LIVE'),
  ('P-07', 2, 1, 5, 'count', 'LIVE'),
  ('P-08', 30, 0, 240, 'min', 'LIVE'),
  ('P-09', 3, 1, 10, 'count', 'LIVE'),
  ('P-10a', 3, 1, 10, 'count', 'LIVE'),
  ('P-10b', 7, 1, 30, 'days', 'FIXED'),
  ('P-53', 15, 5, 50, 'count', 'LIVE');
--> statement-breakpoint
SELECT admin.add_parameters('0020');
--> statement-breakpoint
-- One command after the other for one patient. In the lock order it is the patient (SAD §10.5): after
-- the products, and before a request or a reservation.
CREATE FUNCTION kernel.lock_patient(patient uuid) RETURNS void LANGUAGE sql AS $$
  SELECT pg_advisory_xact_lock(hashtextextended('patient ' || patient, 0))
$$;
--> statement-breakpoint
-- The names had a lock of their own, and one is enough. The trigger of 0016 calls it by this name.
CREATE OR REPLACE FUNCTION discovery.lock_typed_names(patient uuid) RETURNS void LANGUAGE sql AS $$
  SELECT kernel.lock_patient(patient)
$$;
--> statement-breakpoint
-- INV-29, FR-ABU-002. Only when a patient asks: a request that is opened again does not count, and
-- nothing that already runs may fail because of this.
CREATE FUNCTION discovery.few_open_requests() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM kernel.lock_patient(NEW.patient_id);
  IF (
    SELECT count(*) FROM discovery.request r
    WHERE r.patient_id = NEW.patient_id AND r.id <> NEW.id AND r.reopened = 0
      AND r.state IN ('OPEN', 'SATISFIED') AND r.expires_at > pg_catalog.now()
  ) >= (
    SELECT (s."values" -> 'P-07')::int FROM admin.parameter_set s ORDER BY s.version DESC LIMIT 1
  ) THEN
    RAISE EXCEPTION 'INV-29 requests: this patient has enough open requests'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER request_few_open BEFORE UPDATE OF state ON discovery.request
  FOR EACH ROW WHEN (OLD.state = 'DRAFT' AND NEW.state = 'OPEN')
  EXECUTE FUNCTION discovery.few_open_requests();
--> statement-breakpoint
-- INV-29, FR-RES-012.
CREATE FUNCTION reservation.few_active() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM kernel.lock_patient(NEW.patient_id);
  IF (
    SELECT count(*) FROM reservation.reservation r
    WHERE r.patient_id = NEW.patient_id AND r.state IN ('PENDING_CONFIRMATION', 'CONFIRMED')
      AND reservation.ends_at(r) > pg_catalog.now()
  ) >= (
    SELECT (s."values" -> 'P-09')::int FROM admin.parameter_set s ORDER BY s.version DESC LIMIT 1
  ) THEN
    RAISE EXCEPTION 'INV-29 reservations: this patient has enough reservations'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER reservation_few_active BEFORE INSERT ON reservation.reservation
  FOR EACH ROW WHEN (NEW.state IN ('PENDING_CONFIRMATION', 'CONFIRMED'))
  EXECUTE FUNCTION reservation.few_active();
--> statement-breakpoint
-- For the module that decides whether a patient may ask: when somebody did not come (FR-RES-016), and
-- how long the pause is that this can lead to. P-10b counts as it was when the patient reserved.
CREATE FUNCTION reservation.not_collected(patient uuid)
RETURNS TABLE (at timestamptz, pause_days integer)
LANGUAGE sql STABLE SET search_path = '' AS $$
  -- One whose time is over has expired, also before the clock has come round (NFR-PERF-06).
  SELECT r.expires_at,
    coalesce((SELECT (s."values" -> 'P-10b')::int FROM admin.parameter_set s
              WHERE s.version = r.param_version),
             (SELECT p.standard FROM admin.parameter p WHERE p.id = 'P-10b'))
  FROM reservation.reservation r
  WHERE r.patient_id = patient AND r.expires_at > pg_catalog.now() - interval '60 days'
    AND (r.state = 'EXPIRED' OR (r.state = 'CONFIRMED' AND r.expires_at <= pg_catalog.now()))
$$;
