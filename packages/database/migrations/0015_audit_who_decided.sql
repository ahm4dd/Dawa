-- FR-AUD-002, INV-14 (issues 119 and 125): the audit record names whoever has decided, and the system
-- when time has. Records that are already there stay as they are: nothing can change them.

-- When somebody last decided about the pharmacy, or the clock did. Together with it the record names
-- decided_by, also if it is the same person as before. Empty: decided before this column existed.
ALTER TABLE pharmacy.pharmacy ADD COLUMN decided_at timestamptz;
--> statement-breakpoint
-- As in 0006, and new: "who:when" records the column "who" each time that the column "when" changes.
CREATE OR REPLACE FUNCTION audit.record_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  entity  text := TG_ARGV[0];
  old_row jsonb := CASE WHEN TG_OP <> 'INSERT' THEN jsonb_strip_nulls(to_jsonb(OLD)) END;
  new_row jsonb := CASE WHEN TG_OP <> 'DELETE' THEN jsonb_strip_nulls(to_jsonb(NEW)) END;
  this    jsonb := coalesce(new_row, old_row);
  name    text := this ->> 'id';
  person  uuid;
  before  jsonb;
  after   jsonb;
BEGIN
  SELECT jsonb_object_agg(c, old_row -> c) FILTER (WHERE old_row IS NOT NULL),
         jsonb_object_agg(c, new_row -> c) FILTER (WHERE new_row IS NOT NULL)
  INTO before, after
  FROM unnest(TG_ARGV[2:]) AS argument,
       split_part(argument, ':', 1) AS c,
       split_part(argument, ':', 2) AS with_it
  WHERE old_row -> c IS DISTINCT FROM new_row -> c
     OR old_row -> with_it IS DISTINCT FROM new_row -> with_it;
  IF before IS NULL AND after IS NULL THEN
    RETURN NULL;
  END IF;
  -- These rows lead to an account, so for a patient their own ID must not be here either.
  IF entity IN ('account', 'passkey', 'staff')
    OR (entity = 'invitation' AND this ->> 'kind' = 'patient')
  THEN
    person := coalesce(this ->> 'account_id', this ->> 'id')::uuid;
    name := audit.name_of(person, coalesce(
      this ->> 'kind', (SELECT a.kind FROM identity.account a WHERE a.id = person)), 'account');
  END IF;
  PERFORM audit.write(
    CASE TG_OP WHEN 'INSERT' THEN 'created' WHEN 'UPDATE' THEN 'changed' ELSE 'removed' END,
    entity, name, before, after, TG_ARGV[1] = 'time'
  );
  RETURN NULL;
END $$;
--> statement-breakpoint
DROP TRIGGER pharmacy_audit ON pharmacy.pharmacy;
--> statement-breakpoint
CREATE TRIGGER pharmacy_audit AFTER INSERT OR UPDATE OR DELETE ON pharmacy.pharmacy
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'pharmacy', 'person', 'number', 'state', 'state_reason', 'licence_no', 'licence_authority',
    'licence_expires_on', 'decided_at', 'decided_by:decided_at', 'paused_at', 'paused_until',
    'address_ckb', 'address_ar', 'address_en', 'phone', 'hours_changed_at',
    'hours_changed_by:hours_changed_at');
--> statement-breakpoint
-- The steps that discovery.moved_in_time allows only after the time is over. A HOLDING request is
-- closed by whoever ends its last reservation. One function for both triggers, so that every step has
-- exactly one record.
CREATE FUNCTION discovery.ended_by_time(before discovery.request, after discovery.request)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT after.state IN ('HOLDING', 'EXPIRED')
    OR (before.state IN ('OPEN', 'SATISFIED') AND after.state = 'CLOSED'
        AND NOT after.closed_by_patient)
$$;
--> statement-breakpoint
DROP TRIGGER request_audit_step ON discovery.request;
--> statement-breakpoint
CREATE TRIGGER request_audit_step AFTER UPDATE OF state ON discovery.request
  FOR EACH ROW WHEN (NOT discovery.ended_by_time(OLD, NEW))
  EXECUTE FUNCTION audit.record_change('request', 'person', 'state');
--> statement-breakpoint
DROP TRIGGER request_audit_time ON discovery.request;
--> statement-breakpoint
CREATE TRIGGER request_audit_time AFTER UPDATE OF state ON discovery.request
  FOR EACH ROW WHEN (discovery.ended_by_time(OLD, NEW))
  EXECUTE FUNCTION audit.record_change('request', 'time', 'state');
