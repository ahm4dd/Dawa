-- FR-PHA-040: the numbers of a pharmacy over 7 and 30 days. Only indexes, no new data.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
CREATE INDEX reservation_of_pharmacy ON reservation.reservation (pharmacy_id, created_at DESC);
--> statement-breakpoint
-- Also finds the answers to a request, as the one that it replaces.
CREATE INDEX response_to_request ON discovery.response (request_id, pharmacy_id);
--> statement-breakpoint
DROP INDEX discovery.response_by_request;
