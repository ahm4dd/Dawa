-- Brands and names in Arabic and Kurdish, for searching only (ADR-0027). Server start fills them.
ALTER TABLE catalogue.product_name
  ADD COLUMN kind    text NOT NULL DEFAULT 'spelling'
    CONSTRAINT product_name_kind_check CHECK (kind IN ('official', 'spelling', 'brand')),
  -- Whether a pharmacist has confirmed it (NFR-SAF-03).
  ADD COLUMN checked boolean NOT NULL DEFAULT false;
--> statement-breakpoint
UPDATE catalogue.product_name n SET kind = 'official', checked = true
FROM catalogue.product p WHERE p.id = n.product_id AND p.name = n.name AND n.language = 'en';
--> statement-breakpoint
ALTER TABLE catalogue.product_name
  ALTER COLUMN kind DROP DEFAULT,
  ALTER COLUMN checked DROP DEFAULT;
--> statement-breakpoint
-- Names of controlled medicines. Who types one gets a clear answer, and no similar name (INV-09).
CREATE TABLE catalogue.controlled_name (
  search_key text PRIMARY KEY CHECK (search_key <> '')
);
