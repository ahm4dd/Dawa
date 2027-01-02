-- FR-NOT-001, FR-NOT-016: alerts for new requests and reservations, not only tests.
-- The references lock these tables for a moment.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO admin.parameter (id, standard, least, most, unit, mode) VALUES
  ('P-45', 5, 0, 10, 'count', 'LIVE');
--> statement-breakpoint
SELECT admin.add_parameters('0026');
--> statement-breakpoint
ALTER TABLE notify.delivery
  DROP CONSTRAINT delivery_kind_check,
  ADD COLUMN pharmacy_id    uuid REFERENCES pharmacy.pharmacy (id),
  ADD COLUMN request_id     uuid REFERENCES discovery.request (id) ON DELETE CASCADE,
  ADD COLUMN reservation_id uuid REFERENCES reservation.reservation (id) ON DELETE CASCADE,
  -- From 1. A reservation is announced again until somebody decides.
  ADD COLUMN round          integer NOT NULL DEFAULT 1 CHECK (round > 0),
  ADD CONSTRAINT delivery_about CHECK (CASE kind
    WHEN 'TEST' THEN num_nonnulls(pharmacy_id, request_id, reservation_id) = 0
    WHEN 'REQUEST' THEN num_nonnulls(pharmacy_id, request_id) = 2 AND reservation_id IS NULL
    WHEN 'RESERVATION' THEN num_nonnulls(pharmacy_id, reservation_id) = 2 AND request_id IS NULL
    ELSE false END);
--> statement-breakpoint
-- A job can run twice. Without these, a phone would get the same alert twice.
CREATE UNIQUE INDEX delivery_of_request ON notify.delivery (request_id, target_id, pharmacy_id)
  WHERE kind = 'REQUEST';
--> statement-breakpoint
CREATE UNIQUE INDEX delivery_of_reservation ON notify.delivery (reservation_id, target_id, round)
  WHERE kind = 'RESERVATION';
