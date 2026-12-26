CREATE SCHEMA kernel;
--> statement-breakpoint
CREATE SCHEMA discovery;
--> statement-breakpoint
CREATE SCHEMA reservation;
--> statement-breakpoint
-- INV-08: the only state changes the database accepts. Later stages add rows here.
CREATE TABLE kernel.allowed_transition (
  entity     text NOT NULL,
  from_state text NOT NULL,
  to_state   text NOT NULL,
  PRIMARY KEY (entity, from_state, to_state)
);
--> statement-breakpoint
INSERT INTO kernel.allowed_transition (entity, from_state, to_state) VALUES
  ('request', 'DRAFT', 'OPEN'),
  ('request', 'OPEN', 'SATISFIED'),
  ('reservation', 'PENDING_CONFIRMATION', 'CONFIRMED'),
  ('reservation', 'CONFIRMED', 'COLLECTED');
--> statement-breakpoint
CREATE FUNCTION kernel.check_transition() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state <> OLD.state AND NOT EXISTS (
    SELECT 1 FROM kernel.allowed_transition t
    WHERE t.entity = TG_ARGV[0] AND t.from_state = OLD.state AND t.to_state = NEW.state
  ) THEN
    RAISE EXCEPTION 'INV-08: % cannot change from % to %', TG_ARGV[0], OLD.state, NEW.state
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TABLE discovery.request (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id   uuid NOT NULL,
  state        text NOT NULL DEFAULT 'DRAFT' CHECK (state IN ('DRAFT', 'OPEN', 'SATISFIED')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  expires_at   timestamptz,
  CHECK (state = 'DRAFT' OR (submitted_at IS NOT NULL AND expires_at > submitted_at))
);
--> statement-breakpoint
CREATE INDEX request_by_patient ON discovery.request (patient_id, created_at DESC);
--> statement-breakpoint
CREATE TRIGGER request_transition BEFORE UPDATE OF state ON discovery.request
  FOR EACH ROW EXECUTE FUNCTION kernel.check_transition('request');
--> statement-breakpoint
CREATE TABLE discovery.request_line (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES discovery.request (id),
  product_id uuid NOT NULL REFERENCES catalogue.product (id),
  quantity   integer NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  UNIQUE (id, request_id),
  UNIQUE (request_id, product_id)
);
--> statement-breakpoint
-- INV-25: what was asked never changes after the pharmacies have seen it.
CREATE FUNCTION discovery.lines_only_in_draft() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  request uuid := CASE WHEN TG_OP = 'INSERT' THEN NEW.request_id ELSE OLD.request_id END;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM discovery.request r WHERE r.id = request AND r.state = 'DRAFT') THEN
    RAISE EXCEPTION 'INV-25: the lines of a submitted request cannot change'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
--> statement-breakpoint
CREATE TRIGGER request_line_immutable BEFORE INSERT OR UPDATE OR DELETE ON discovery.request_line
  FOR EACH ROW EXECUTE FUNCTION discovery.lines_only_in_draft();
--> statement-breakpoint
CREATE TABLE discovery.broadcast (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id   uuid NOT NULL REFERENCES discovery.request (id),
  pharmacy_id  uuid NOT NULL REFERENCES pharmacy.pharmacy (id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  answer_until timestamptz NOT NULL,
  CONSTRAINT inv02_asked_once UNIQUE (request_id, pharmacy_id)
);
--> statement-breakpoint
CREATE INDEX broadcast_board ON discovery.broadcast (pharmacy_id, created_at DESC);
--> statement-breakpoint
CREATE TABLE discovery.response (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id      uuid NOT NULL,
  request_line_id uuid NOT NULL,
  pharmacy_id     uuid NOT NULL,
  status          text NOT NULL CHECK (status IN ('AVAILABLE', 'UNAVAILABLE')),
  quantity        integer CHECK (quantity >= 1),
  created_at      timestamptz NOT NULL DEFAULT now(),
  superseded_at   timestamptz,
  CHECK ((status = 'AVAILABLE') = (quantity IS NOT NULL)),
  FOREIGN KEY (request_line_id, request_id) REFERENCES discovery.request_line (id, request_id),
  -- Only a pharmacy that was asked can answer.
  FOREIGN KEY (request_id, pharmacy_id) REFERENCES discovery.broadcast (request_id, pharmacy_id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX inv05_one_current_response
  ON discovery.response (request_line_id, pharmacy_id) WHERE superseded_at IS NULL;
--> statement-breakpoint
CREATE TABLE reservation.reservation (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id   uuid NOT NULL REFERENCES discovery.request (id),
  patient_id   uuid NOT NULL,
  pharmacy_id  uuid NOT NULL REFERENCES pharmacy.pharmacy (id),
  state        text NOT NULL DEFAULT 'PENDING_CONFIRMATION'
               CHECK (state IN ('PENDING_CONFIRMATION', 'CONFIRMED', 'COLLECTED')),
  -- Plain text only in the prototype. The pilot stores a keyed hash (SAD §10.3, INV-15).
  pickup_code  text NOT NULL CHECK (pickup_code ~ '^[A-HJKMNP-Z2-9]{6}$'),
  created_at   timestamptz NOT NULL DEFAULT now(),
  confirm_by   timestamptz NOT NULL,
  confirmed_at timestamptz,
  expires_at   timestamptz,
  collected_at timestamptz,
  UNIQUE (id, request_id),
  CHECK ((state = 'PENDING_CONFIRMATION') = (confirmed_at IS NULL)),
  CHECK ((confirmed_at IS NULL) = (expires_at IS NULL)),
  CHECK ((state = 'COLLECTED') = (collected_at IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX reservation_by_patient ON reservation.reservation (patient_id, created_at DESC);
--> statement-breakpoint
CREATE UNIQUE INDEX inv15_active_pickup_code ON reservation.reservation (pharmacy_id, pickup_code)
  WHERE state IN ('PENDING_CONFIRMATION', 'CONFIRMED');
--> statement-breakpoint
CREATE TRIGGER reservation_transition BEFORE UPDATE OF state ON reservation.reservation
  FOR EACH ROW EXECUTE FUNCTION kernel.check_transition('reservation');
--> statement-breakpoint
CREATE TABLE reservation.reservation_line (
  reservation_id  uuid NOT NULL,
  request_id      uuid NOT NULL,
  request_line_id uuid NOT NULL,
  response_id     uuid NOT NULL REFERENCES discovery.response (id),
  product_id      uuid NOT NULL REFERENCES catalogue.product (id),
  quantity        integer NOT NULL CHECK (quantity >= 1),
  -- Becomes false when a reservation ends without collection. That starts with the pilot.
  holds_line      boolean NOT NULL DEFAULT true,
  PRIMARY KEY (reservation_id, request_line_id),
  FOREIGN KEY (reservation_id, request_id) REFERENCES reservation.reservation (id, request_id),
  FOREIGN KEY (request_line_id, request_id) REFERENCES discovery.request_line (id, request_id)
);
--> statement-breakpoint
CREATE UNIQUE INDEX inv04_one_holder
  ON reservation.reservation_line (request_line_id) WHERE holds_line;
--> statement-breakpoint
-- INV-05 and INV-27: a reservation takes only what this pharmacy has offered.
CREATE FUNCTION reservation.line_matches_response() RETURNS trigger LANGUAGE plpgsql AS $$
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
      AND a.quantity >= NEW.quantity
  ) THEN
    RAISE EXCEPTION 'INV-27: this pharmacy has not offered this medicine and quantity'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER reservation_line_offer BEFORE INSERT ON reservation.reservation_line
  FOR EACH ROW EXECUTE FUNCTION reservation.line_matches_response();
