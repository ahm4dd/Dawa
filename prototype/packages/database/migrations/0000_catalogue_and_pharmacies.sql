CREATE SCHEMA catalogue;
--> statement-breakpoint
CREATE SCHEMA pharmacy;
--> statement-breakpoint
CREATE TABLE catalogue.product (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  position integer NOT NULL UNIQUE,
  name     text NOT NULL,
  strength text NOT NULL,
  form     text NOT NULL CHECK (form IN ('tablet', 'capsule', 'inhaler', 'pen', 'sachet', 'syrup')),
  UNIQUE (name, strength, form)
);
--> statement-breakpoint
CREATE TABLE pharmacy.pharmacy (
  id     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number integer NOT NULL UNIQUE CHECK (number > 0)
);
