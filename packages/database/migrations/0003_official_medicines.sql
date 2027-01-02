-- The official medicine list replaces the forty medicines written for the demo (ADR-0024).
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
ALTER TABLE catalogue.product
  DROP CONSTRAINT product_form_check,
  DROP CONSTRAINT product_name_strength_form_key,
  DROP COLUMN position,
  DROP COLUMN search_ckb,
  DROP COLUMN search_ar,
  ADD COLUMN code          text,
  ADD COLUMN route         text,
  ADD COLUMN official_form text,
  ADD COLUMN source        text,
  ADD COLUMN controlled    boolean NOT NULL DEFAULT false,
  -- What was there before was not checked against any source. Old requests keep it.
  ADD COLUMN status        text NOT NULL DEFAULT 'hidden'
    CONSTRAINT product_status_check CHECK (status IN ('active', 'hidden', 'recalled'));
--> statement-breakpoint
UPDATE catalogue.product SET form = 'injection' WHERE form = 'pen';
--> statement-breakpoint
ALTER TABLE catalogue.product
  ALTER COLUMN controlled DROP DEFAULT,
  ALTER COLUMN status     DROP DEFAULT,
  ADD CONSTRAINT product_form_check CHECK (form IN (
    'tablet', 'capsule', 'syrup', 'sachet', 'drops', 'inhaler', 'injection', 'cream',
    'suppository', 'other'
  )),
  -- Nothing can be offered without a source.
  ADD CONSTRAINT product_source_check CHECK (
    status <> 'active'
    OR (code IS NOT NULL AND route IS NOT NULL AND official_form IS NOT NULL AND source IS NOT NULL)
  ),
  -- The agency uses some codes for several medicines, so the code alone does not name one.
  ADD CONSTRAINT product_official_key UNIQUE (code, name, strength, route, official_form);
--> statement-breakpoint
-- Every name and spelling, with the words that a search may find (FR-CAT-010).
CREATE TABLE catalogue.product_name (
  product_id uuid NOT NULL REFERENCES catalogue.product (id),
  language   text NOT NULL CHECK (language IN ('en', 'ckb', 'ar')),
  name       text NOT NULL,
  search_key text NOT NULL,
  PRIMARY KEY (product_id, language, name)
);
--> statement-breakpoint
CREATE INDEX product_name_search ON catalogue.product_name USING gin (search_key gin_trgm_ops);
--> statement-breakpoint
-- INV-09. The share lock makes a change of the product wait for commands that already use it.
CREATE FUNCTION catalogue.assert_product_allowed(product uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  found catalogue.product%ROWTYPE;
BEGIN
  SELECT * INTO found FROM catalogue.product p WHERE p.id = product FOR SHARE;
  IF found.controlled OR found.status = 'recalled' THEN
    RAISE EXCEPTION 'INV-09: this medicine cannot be requested or offered'
      USING ERRCODE = 'check_violation';
  END IF;
END $$;
--> statement-breakpoint
CREATE FUNCTION discovery.line_allowed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM catalogue.assert_product_allowed(NEW.product_id);
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER inv09_request_line BEFORE INSERT OR UPDATE OF product_id ON discovery.request_line
  FOR EACH ROW EXECUTE FUNCTION discovery.line_allowed();
--> statement-breakpoint
-- A pharmacy can still say that it has none.
CREATE FUNCTION discovery.answer_allowed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM catalogue.assert_product_allowed(l.product_id)
  FROM discovery.request_line l WHERE l.id = NEW.request_line_id;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER inv09_response BEFORE INSERT ON discovery.response
  FOR EACH ROW WHEN (NEW.status = 'AVAILABLE') EXECUTE FUNCTION discovery.answer_allowed();
--> statement-breakpoint
CREATE TRIGGER inv09_reservation_line BEFORE INSERT ON reservation.reservation_line
  FOR EACH ROW EXECUTE FUNCTION discovery.line_allowed();
