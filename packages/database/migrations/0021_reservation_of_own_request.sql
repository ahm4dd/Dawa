-- INV-27, SAD §10.3: a reservation belongs to the patient of its request. The application has always
-- loaded the request together with its patient, so there should be no row that breaks this. If there is
-- one, the migration stops here and changes nothing: a person has to look at it.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE discovery.request
  ADD CONSTRAINT request_of_patient UNIQUE (id, patient_id);
--> statement-breakpoint
-- The key on the request alone stays: it costs nothing, and names a missing request by itself.
ALTER TABLE reservation.reservation
  ADD CONSTRAINT inv27_own_request
  FOREIGN KEY (request_id, patient_id) REFERENCES discovery.request (id, patient_id);
