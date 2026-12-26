-- FR-REQ-042, FR-REQ-045, NFR-PERF-06: requests end on time. The clock of the database decides.
INSERT INTO kernel.allowed_transition (entity, from_state, to_state) VALUES
  ('request', 'OPEN', 'HOLDING'),
  ('request', 'OPEN', 'EXPIRED'),
  ('request', 'SATISFIED', 'HOLDING'),
  ('request', 'SATISFIED', 'CLOSED'),
  ('request', 'HOLDING', 'OPEN'),
  ('request', 'HOLDING', 'CLOSED');
--> statement-breakpoint
ALTER TABLE discovery.request
  -- Tells "you closed it" from "its time is over". Until now only patients could close one.
  ADD COLUMN closed_by_patient boolean NOT NULL DEFAULT false,
  -- P-66: how often a pharmacy that failed a hold has given the patient more time.
  ADD COLUMN reopened integer NOT NULL DEFAULT 0
    CONSTRAINT request_reopened_check CHECK (reopened BETWEEN 0 AND 3),
  DROP CONSTRAINT request_state_check,
  ADD CONSTRAINT request_state_check
    CHECK (state IN ('DRAFT', 'OPEN', 'SATISFIED', 'HOLDING', 'CLOSED', 'EXPIRED'));
--> statement-breakpoint
UPDATE discovery.request SET closed_by_patient = true WHERE state = 'CLOSED';
--> statement-breakpoint
ALTER TABLE discovery.request
  ADD CONSTRAINT request_closed_by_patient_check CHECK (NOT closed_by_patient OR state = 'CLOSED');
--> statement-breakpoint
CREATE INDEX request_due ON discovery.request (expires_at) WHERE state IN ('OPEN', 'SATISFIED');
--> statement-breakpoint
-- The state that a request has at this moment, also when nobody has written it down yet.
-- Lists and commands read it here, so a late timer never lets a late action through.
CREATE FUNCTION discovery.state_now(r discovery.request) RETURNS text LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN r.state NOT IN ('OPEN', 'SATISFIED') OR r.expires_at > now() THEN r.state
    WHEN EXISTS (
      SELECT 1 FROM reservation.reservation v
      WHERE v.request_id = r.id AND v.state IN ('PENDING_CONFIRMATION', 'CONFIRMED')
    ) THEN 'HOLDING'
    WHEN EXISTS (SELECT 1 FROM reservation.reservation v WHERE v.request_id = r.id) THEN 'CLOSED'
    ELSE 'EXPIRED'
  END
$$;
--> statement-breakpoint
CREATE INDEX reservation_by_request ON reservation.reservation (request_id);
--> statement-breakpoint
-- Not reserved after its time, and not ended before it.
CREATE FUNCTION discovery.moved_in_time() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state = 'SATISFIED' AND OLD.expires_at <= now() THEN
    RAISE EXCEPTION 'NFR-PERF-06: the time of this request is over' USING ERRCODE = 'check_violation';
  END IF;
  IF (NEW.state IN ('HOLDING', 'EXPIRED') OR (OLD.state = 'SATISFIED' AND NEW.state = 'CLOSED'))
    AND OLD.expires_at > now()
  THEN
    RAISE EXCEPTION 'INV-08: this request still has time' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER request_in_time BEFORE UPDATE OF state ON discovery.request
  FOR EACH ROW WHEN (NEW.state <> OLD.state) EXECUTE FUNCTION discovery.moved_in_time();
--> statement-breakpoint
-- No late answer (FR-REQ-043). The one exception: a pharmacy that refuses a reservation no
-- longer has the medicine, and that must be recorded at any time (FR-RES-009).
CREATE FUNCTION discovery.answered_in_time() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM discovery.broadcast b
    WHERE b.request_id = NEW.request_id AND b.pharmacy_id = NEW.pharmacy_id
      AND b.answer_until <= now()
  ) AND NOT (
    NEW.status = 'UNAVAILABLE' AND EXISTS (
      SELECT 1 FROM reservation.reservation v
      WHERE v.request_id = NEW.request_id AND v.pharmacy_id = NEW.pharmacy_id
        AND v.state = 'DECLINED'
    )
  ) THEN
    RAISE EXCEPTION 'NFR-PERF-06: the time to answer is over' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER response_in_time BEFORE INSERT ON discovery.response
  FOR EACH ROW EXECUTE FUNCTION discovery.answered_in_time();
