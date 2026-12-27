-- Which lines of the official list are one medicine to a patient (FR-CAT-012). Not the equivalence
-- group of FR-CAT-002. Worked out by packages/medicines; server start fills both columns.
ALTER TABLE catalogue.product
  ADD COLUMN family text,
  ADD COLUMN title  text;
--> statement-breakpoint
UPDATE catalogue.product SET family = '= ' || lower(name), title = name;
--> statement-breakpoint
ALTER TABLE catalogue.product
  ALTER COLUMN family SET NOT NULL,
  ALTER COLUMN title  SET NOT NULL;
--> statement-breakpoint
CREATE INDEX product_family_idx ON catalogue.product (family);
--> statement-breakpoint
-- A name of one substance is no name of a mixture that holds it (H-01).
ALTER TABLE catalogue.product_name
  DROP CONSTRAINT product_name_kind_check,
  ADD CONSTRAINT product_name_kind_check
    CHECK (kind IN ('official', 'spelling', 'ingredient', 'brand'));
