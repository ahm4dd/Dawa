-- FR-REQ-001: one request for several medicines. Lines, answers and reservations of lines exist
-- since 0001; until now every request had exactly one line.
INSERT INTO admin.parameter (id, standard, least, most, unit, mode) VALUES
  ('P-05', 5, 1, 10, 'count', 'FIXED');
--> statement-breakpoint
SELECT admin.add_parameters('0013');
--> statement-breakpoint
-- The order in which the patient has written them. Also the most that a request can ever have; the
-- application checks the number in force.
ALTER TABLE discovery.request_line
  ADD COLUMN position smallint NOT NULL DEFAULT 1
    CONSTRAINT request_line_position_check CHECK (position BETWEEN 1 AND 10),
  ADD CONSTRAINT request_line_place UNIQUE (request_id, position);
--> statement-breakpoint
ALTER TABLE discovery.request_line ALTER COLUMN position DROP DEFAULT;
--> statement-breakpoint
-- FR-REQ-011: what a patient and a pharmacist can say on the phone. Random, so that it tells
-- neither a number nor a time, and nothing in the application accepts it.
ALTER TABLE discovery.request ADD COLUMN public_ref text;
--> statement-breakpoint
UPDATE discovery.request r SET public_ref = 'R-' || (
  SELECT string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
  FROM generate_series(1, 5) WHERE r.id IS NOT NULL);
--> statement-breakpoint
ALTER TABLE discovery.request
  ALTER COLUMN public_ref SET NOT NULL,
  ADD CONSTRAINT request_public_ref_check CHECK (public_ref ~ '^R-[A-HJKMNP-Z2-9]{5}$'),
  ADD CONSTRAINT request_public_ref UNIQUE (public_ref);
--> statement-breakpoint
CREATE INDEX response_by_request ON discovery.response (request_id);
--> statement-breakpoint
CREATE FUNCTION discovery.has_free_line(request uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM discovery.request_line l
    WHERE l.request_id = has_free_line.request AND NOT EXISTS (
      SELECT 1 FROM reservation.reservation_line h
      WHERE h.request_line_id = l.id AND h.holds_line))
$$;
--> statement-breakpoint
CREATE FUNCTION discovery.has_active_reservation(request uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM reservation.reservation v
    WHERE v.request_id = has_active_reservation.request
      AND v.state IN ('PENDING_CONFIRMATION', 'CONFIRMED'))
$$;
--> statement-breakpoint
CREATE FUNCTION discovery.is_held_at(line uuid, pharmacy uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1
    FROM reservation.reservation_line h
    JOIN reservation.reservation v ON v.id = h.reservation_id
    WHERE h.request_line_id = is_held_at.line AND h.holds_line
      AND v.pharmacy_id = is_held_at.pharmacy)
$$;
--> statement-breakpoint
-- FR-REQ-041, FR-REQ-042: the state that follows from the reservations of a request. Only for whoever
-- has locked the request, in a statement of its own after the lock. Lists read `state_now`.
CREATE FUNCTION discovery.settled_state(r discovery.request) RETURNS text LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN r.state = 'HOLDING' AND NOT discovery.has_active_reservation(r.id) THEN 'CLOSED'
    WHEN r.state NOT IN ('OPEN', 'SATISFIED') THEN r.state
    WHEN r.expires_at <= now() THEN discovery.state_now(r)
    WHEN discovery.has_free_line(r.id) THEN 'OPEN'
    ELSE 'SATISFIED'
  END
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION discovery.moved_in_time() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.state = 'DRAFT' AND NOT discovery.has_free_line(NEW.id) THEN
    RAISE EXCEPTION 'FR-REQ-001: a request without a medicine' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.state = 'SATISFIED' AND OLD.expires_at <= now() THEN
    RAISE EXCEPTION 'NFR-PERF-06: the time of this request is over' USING ERRCODE = 'check_violation';
  END IF;
  -- HOLDING and EXPIRED come only with time, and so does CLOSED, unless the patient does it.
  -- The time of a HOLDING request was over already, although now() may be a moment before that: it
  -- is the time at which the transaction began, and this one has waited for the lock.
  IF OLD.state <> 'HOLDING' AND OLD.expires_at > now() AND (NEW.state IN ('HOLDING', 'EXPIRED')
    OR (NEW.state = 'CLOSED' AND NOT NEW.closed_by_patient))
  THEN
    RAISE EXCEPTION 'INV-08: this request still has time' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.state <> 'DRAFT' AND NEW.state IN ('OPEN', 'SATISFIED')
    AND discovery.has_free_line(NEW.id) <> (NEW.state = 'OPEN')
  THEN
    RAISE EXCEPTION 'FR-REQ-041: a request is satisfied when all its medicines are reserved'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.state = 'CLOSED' AND NOT NEW.closed_by_patient
    AND discovery.has_active_reservation(NEW.id)
  THEN
    RAISE EXCEPTION 'FR-REQ-042: a medicine is still waiting for this patient'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
-- As in 0004, but only for the medicines that were in the refused reservation (FR-RES-009).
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
        AND v.state = 'DECLINED'
    )
  ) THEN
    RAISE EXCEPTION 'NFR-PERF-06: the time to answer is over' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
-- INV-11: when the patient was first shown this offer. Only a shown offer can be reserved, and only
-- of a shown one does the patient hear that it was taken back.
ALTER TABLE discovery.response
  ADD COLUMN shown_at timestamptz,
  ADD CONSTRAINT response_shown_check CHECK (shown_at IS NULL OR status = 'AVAILABLE');
--> statement-breakpoint
-- Until now the five oldest offers were shown. The old trigger would refuse to write that down.
ALTER TABLE discovery.response DISABLE TRIGGER response_replaceable;
--> statement-breakpoint
UPDATE discovery.response a SET shown_at = a.created_at
WHERE a.status = 'AVAILABLE' AND (
  SELECT count(*) FROM discovery.response older
  WHERE older.request_line_id = a.request_line_id AND older.status = 'AVAILABLE'
    AND (older.created_at, older.id) < (a.created_at, a.id)) < 5;
--> statement-breakpoint
ALTER TABLE discovery.response ENABLE TRIGGER response_replaceable;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION discovery.answer_replaceable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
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
-- As in 0001, and the patient must have been shown the offer.
CREATE OR REPLACE FUNCTION reservation.line_matches_response() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM discovery.response a
    JOIN reservation.reservation r ON r.id = NEW.reservation_id
    WHERE a.id = NEW.response_id
      AND a.request_line_id = NEW.request_line_id
      AND a.pharmacy_id = r.pharmacy_id
      AND a.status = 'AVAILABLE'
      AND a.superseded_at IS NULL
      AND a.shown_at IS NOT NULL
      AND a.quantity >= NEW.quantity
  ) THEN
    RAISE EXCEPTION 'INV-27: this pharmacy has not offered this medicine and quantity'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
