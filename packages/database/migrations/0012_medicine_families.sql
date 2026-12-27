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
