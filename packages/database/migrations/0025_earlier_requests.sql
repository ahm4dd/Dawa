-- FR-RSP-015: staff search the closed requests of their pharmacy.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
-- How many days back. The migration that brings P-19 (issue 62) must also refuse a P-71 that is longer.
INSERT INTO admin.parameter (id, standard, least, most, unit, mode) VALUES
  ('P-71', 30, 7, 90, 'days', 'LIVE');
--> statement-breakpoint
SELECT admin.add_parameters('0025');
--> statement-breakpoint
-- A search begins with the medicine, because a pharmacy can have thousands of requests in P-71 days.
CREATE INDEX request_line_product ON discovery.request_line (product_id, request_id);
--> statement-breakpoint
CREATE INDEX response_product ON discovery.response (product_id, pharmacy_id)
  WHERE superseded_at IS NULL;
