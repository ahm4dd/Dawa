-- FR-NOT-015: an alert at each opening time, which shows whether the devices of a pharmacy get any.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO admin.parameter (id, standard, least, most, unit, mode) VALUES
  ('P-61', 24, 12, 72, 'h', 'LIVE');
--> statement-breakpoint
SELECT admin.add_parameters('0032');
--> statement-breakpoint
ALTER TABLE notify.delivery
  DROP CONSTRAINT delivery_about,
  -- Only of a check: when it was due.
  ADD COLUMN due_at timestamptz,
  ADD CONSTRAINT delivery_about CHECK (CASE kind
    WHEN 'TEST' THEN num_nonnulls(pharmacy_id, request_id, reservation_id, recall_id, due_at) = 0
    WHEN 'REQUEST' THEN num_nonnulls(pharmacy_id, request_id) = 2
      AND num_nonnulls(reservation_id, recall_id, due_at) = 0
    WHEN 'RESERVATION' THEN num_nonnulls(pharmacy_id, reservation_id) = 2
      AND num_nonnulls(request_id, recall_id, due_at) = 0
    WHEN 'RECALL' THEN num_nonnulls(pharmacy_id, recall_id) = 2
      AND num_nonnulls(request_id, reservation_id, due_at) = 0
    WHEN 'CHECK' THEN num_nonnulls(pharmacy_id, due_at) = 2
      AND num_nonnulls(request_id, reservation_id, recall_id) = 0
    ELSE false END);
--> statement-breakpoint
-- A clock can run twice. Begins with the pharmacy, because the clock asks for the newest check of each.
CREATE UNIQUE INDEX delivery_of_check ON notify.delivery (pharmacy_id, due_at, target_id)
  WHERE kind = 'CHECK';
