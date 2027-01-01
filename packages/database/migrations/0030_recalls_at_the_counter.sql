-- FR-ADM-044, H-05 (issue 244): nobody hands over a recalled medicine without having read the recall
-- and checked the packs, and the staff who hold one hear of it on their phones.
-- The references lock these tables for a moment.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE reservation.reservation
  -- The recalls that the staff had checked when they handed it over.
  ADD COLUMN checked_recalls uuid[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT reservation_checked_recalls_check
    CHECK (state = 'COLLECTED' OR checked_recalls = '{}');
--> statement-breakpoint
-- CR-40: of a medicine whose packs are all recalled, none is handed over. The patient gets the others.
ALTER TABLE reservation.reservation_line ADD COLUMN is_kept_back boolean NOT NULL DEFAULT false;
--> statement-breakpoint
CREATE FUNCTION reservation.recalls_are_checked() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  -- Waits for a recall that somebody is recording now. The next statement then sees it.
  PERFORM 1 FROM catalogue.product p
  WHERE p.id IN (
    SELECT l.product_id FROM reservation.reservation_line l WHERE l.reservation_id = NEW.id)
  ORDER BY p.id FOR SHARE;
  IF EXISTS (
    SELECT 1 FROM catalogue.recall r
    JOIN reservation.reservation_line l ON l.product_id = r.product_id
    WHERE l.reservation_id = NEW.id AND r.ended_at IS NULL AND r.id <> ALL (NEW.checked_recalls))
  THEN
    RAISE EXCEPTION 'FR-ADM-044: a recall was not checked' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM reservation.reservation_line l
    WHERE l.reservation_id = NEW.id AND l.is_kept_back <> EXISTS (
      SELECT 1 FROM catalogue.recall r
      WHERE r.product_id = l.product_id AND r.ended_at IS NULL
        AND r.brand IS NULL AND r.batch IS NULL))
  OR NOT EXISTS (
    SELECT 1 FROM reservation.reservation_line l
    WHERE l.reservation_id = NEW.id AND NOT l.is_kept_back)
  THEN
    RAISE EXCEPTION 'CR-40: a recalled medicine stays at the pharmacy' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER recalls_are_checked BEFORE UPDATE OF state ON reservation.reservation
  FOR EACH ROW WHEN (NEW.state = 'COLLECTED' AND OLD.state <> 'COLLECTED')
  EXECUTE FUNCTION reservation.recalls_are_checked();
--> statement-breakpoint
-- A recall asks who holds the medicine now, and who has collected it.
CREATE INDEX reservation_line_product ON reservation.reservation_line (product_id);
--> statement-breakpoint
ALTER TABLE notify.delivery
  DROP CONSTRAINT delivery_about,
  ADD COLUMN recall_id uuid REFERENCES catalogue.recall (id) ON DELETE CASCADE,
  ADD CONSTRAINT delivery_about CHECK (CASE kind
    WHEN 'TEST' THEN num_nonnulls(pharmacy_id, request_id, reservation_id, recall_id) = 0
    WHEN 'REQUEST' THEN num_nonnulls(pharmacy_id, request_id) = 2
      AND num_nonnulls(reservation_id, recall_id) = 0
    WHEN 'RESERVATION' THEN num_nonnulls(pharmacy_id, reservation_id) = 2
      AND num_nonnulls(request_id, recall_id) = 0
    WHEN 'RECALL' THEN num_nonnulls(pharmacy_id, recall_id) = 2
      AND num_nonnulls(request_id, reservation_id) = 0
    ELSE false END);
--> statement-breakpoint
-- A job can run twice. One alert for all reservations of one pharmacy.
CREATE UNIQUE INDEX delivery_of_recall ON notify.delivery (recall_id, target_id, pharmacy_id)
  WHERE kind = 'RECALL';
