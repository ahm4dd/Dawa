-- FR-ADM-040, FR-ADM-042, FR-CAT-007 (issue 243): an authority recalls a medicine, or some packs of it.
-- The list names substances and not brands (SRS F.3), so a recall can also name one brand. Only a
-- recall of all packs takes the medicine out of the search, the requests and the reservations.
CREATE TABLE catalogue.recall (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id    uuid NOT NULL REFERENCES catalogue.product (id),
  brand         text CHECK (char_length(brand) BETWEEN 1 AND 60),
  batch         text CHECK (batch ~ '^[A-Z0-9][A-Z0-9 ./_-]{0,29}$'),
  authority     text NOT NULL CHECK (char_length(authority) BETWEEN 2 AND 80),
  reference     text NOT NULL CHECK (char_length(reference) BETWEEN 1 AND 60),
  issued_on     date NOT NULL,
  recorded_at   timestamptz NOT NULL,
  recorded_by   uuid NOT NULL REFERENCES identity.account (id),
  ended_at      timestamptz,
  ended_by      uuid REFERENCES identity.account (id),
  -- What the medicine is again after a recall of all packs. Written by the trigger.
  status_before text CHECK (status_before IN ('active', 'hidden')),
  CONSTRAINT recall_ended_by_somebody CHECK ((ended_at IS NULL) = (ended_by IS NULL)),
  CONSTRAINT recall_ended_later CHECK (ended_at >= recorded_at)
);
--> statement-breakpoint
COMMENT ON COLUMN catalogue.recall.recorded_by IS 'An administrator, never a patient.';
--> statement-breakpoint
COMMENT ON COLUMN catalogue.recall.ended_by IS 'An administrator, never a patient.';
--> statement-breakpoint
-- The same packs only once. So at most one recall of all packs is in force, and its end is the end.
CREATE UNIQUE INDEX recall_in_force ON catalogue.recall
  (product_id, coalesce(lower(brand), ''), coalesce(batch, '')) WHERE ended_at IS NULL;
--> statement-breakpoint
CREATE FUNCTION catalogue.recall_begins() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  found catalogue.product%ROWTYPE;
BEGIN
  IF NEW.ended_at IS NOT NULL THEN
    RAISE EXCEPTION 'FR-ADM-040: a recall does not begin with its end'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.issued_on > (now() AT TIME ZONE 'Asia/Baghdad')::date THEN
    RAISE EXCEPTION 'FR-ADM-040: a recall cannot be from a later day'
      USING ERRCODE = 'check_violation';
  END IF;
  -- Waits for whoever is using the medicine now, and lets nobody begin (SAD §10.5).
  SELECT * INTO found FROM catalogue.product p WHERE p.id = NEW.product_id FOR NO KEY UPDATE;
  NEW.status_before := NULL;
  IF NEW.brand IS NULL AND NEW.batch IS NULL THEN
    NEW.status_before := CASE found.status WHEN 'active' THEN 'active' ELSE 'hidden' END;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER recall_begins BEFORE INSERT ON catalogue.recall
  FOR EACH ROW EXECUTE FUNCTION catalogue.recall_begins();
--> statement-breakpoint
CREATE FUNCTION catalogue.recall_only_ends() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.ended_at IS NULL AND NEW.ended_at IS NOT NULL
    AND to_jsonb(NEW) - '{ended_at,ended_by}'::text[] = to_jsonb(OLD) - '{ended_at,ended_by}'::text[]
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'FR-ADM-040: a recall can only end, and only once'
    USING ERRCODE = 'check_violation';
END $$;
--> statement-breakpoint
CREATE TRIGGER recall_only_ends BEFORE UPDATE OR DELETE ON catalogue.recall
  FOR EACH ROW EXECUTE FUNCTION catalogue.recall_only_ends();
--> statement-breakpoint
-- FR-ADM-042: the medicine and its recall can never say two different things. INV-09 reads the medicine.
CREATE FUNCTION catalogue.recall_applies() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  UPDATE catalogue.product p
  SET status = CASE WHEN NEW.ended_at IS NULL THEN 'recalled' ELSE NEW.status_before END
  WHERE p.id = NEW.product_id;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE TRIGGER recall_applies AFTER INSERT OR UPDATE ON catalogue.recall
  FOR EACH ROW WHEN (NEW.status_before IS NOT NULL) EXECUTE FUNCTION catalogue.recall_applies();
--> statement-breakpoint
CREATE TRIGGER audit AFTER INSERT OR UPDATE ON catalogue.recall
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'recall', 'person', 'product_id', 'brand', 'batch', 'authority', 'reference', 'issued_on',
    'ended_at');
