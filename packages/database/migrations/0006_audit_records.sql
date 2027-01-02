-- INV-14, FR-AUD-001 to 003, ADR-0016: who changed what and when, stored together with the change.
CREATE SCHEMA audit;
--> statement-breakpoint
CREATE EXTENSION pgcrypto WITH SCHEMA audit;
--> statement-breakpoint
CREATE TABLE audit.record (
  seq            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  recorded_at    timestamptz NOT NULL DEFAULT now(),
  -- "operator" is somebody who runs a command on the server, "unknown" somebody not signed in.
  actor_type     text NOT NULL
    CHECK (actor_type IN ('patient', 'staff', 'admin', 'researcher', 'operator', 'system', 'unknown')),
  actor_id       text,
  -- The pharmacy that the person acts for.
  pharmacy_id    uuid,
  channel        text NOT NULL CHECK (channel IN ('web', 'command', 'system')),
  action         text NOT NULL,
  entity_type    text NOT NULL,
  entity_id      text,
  -- Only what has changed, and never a name or a medicine (FR-AUD-006).
  before         jsonb,
  after          jsonb,
  -- The same for everything that one request to the server has done.
  correlation_id uuid NOT NULL,
  CONSTRAINT actor_is_named
    CHECK ((actor_type IN ('operator', 'system', 'unknown')) = (actor_id IS NULL)),
  CONSTRAINT patient_has_only_a_code CHECK (actor_type <> 'patient' OR actor_id ~ '^p-[0-9a-f]{32}$')
);
--> statement-breakpoint
CREATE INDEX record_by_time ON audit.record (recorded_at);
--> statement-breakpoint
CREATE INDEX record_by_entity ON audit.record (entity_type, entity_id);
--> statement-breakpoint
CREATE INDEX record_by_actor ON audit.record (actor_id);
--> statement-breakpoint
-- FR-AUD-002: with the key of a day, the codes of patients on that day can be worked out again.
CREATE TABLE audit.patient_key (
  day date PRIMARY KEY,
  key bytea NOT NULL CHECK (length(key) = 32)
);
--> statement-breakpoint
CREATE FUNCTION audit.never_changes() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'FR-AUD-003: the audit record can only grow' USING ERRCODE = 'check_violation';
END $$;
--> statement-breakpoint
CREATE TRIGGER record_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON audit.record
  FOR EACH STATEMENT EXECUTE FUNCTION audit.never_changes();
--> statement-breakpoint
CREATE TRIGGER patient_key_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON audit.patient_key
  FOR EACH STATEMENT EXECUTE FUNCTION audit.never_changes();
--> statement-breakpoint
CREATE FUNCTION audit.today() RETURNS date LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT (now() AT TIME ZONE 'UTC')::date
$$;
--> statement-breakpoint
-- Says who acts, until the transaction ends. The application calls it first in every transaction.
-- That is also why the key of a new day is made here: nobody waits for it while holding a lock.
CREATE FUNCTION audit.act_as(
  actor_type text, actor uuid, pharmacy uuid, channel text, correlation uuid
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM set_config('dawa.actor_type', act_as.actor_type, true),
          set_config('dawa.actor_id', coalesce(actor::text, ''), true),
          set_config('dawa.pharmacy_id', coalesce(pharmacy::text, ''), true),
          set_config('dawa.channel', act_as.channel, true),
          set_config('dawa.correlation_id', correlation::text, true);
  IF NOT EXISTS (SELECT 1 FROM audit.patient_key k WHERE k.day = audit.today()) THEN
    INSERT INTO audit.patient_key (day, key)
    VALUES (audit.today(), audit.gen_random_bytes(32)) ON CONFLICT DO NOTHING;
  END IF;
END $$;
--> statement-breakpoint
-- The code of a patient on one day. An account keeps the time when it was made, and that time
-- finds the record of joining. So this record has another code than the requests of that day.
CREATE FUNCTION audit.patient_code(person uuid, purpose text, day date) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT 'p-' || left(encode(
    audit.hmac(convert_to(purpose || ':' || person, 'UTF8'), k.key, 'sha256'), 'hex'), 32)
  FROM audit.patient_key k WHERE k.day = patient_code.day
$$;
--> statement-breakpoint
-- Staff and administrators keep the ID of their account. It says nothing without the database.
-- Nothing is written for an ID that belongs to nobody known.
CREATE FUNCTION audit.name_of(person uuid, kind text, purpose text) RETURNS text
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT CASE WHEN kind = 'patient' THEN audit.patient_code(person, purpose, audit.today())
              WHEN kind IS NOT NULL THEN person::text END
$$;
--> statement-breakpoint
CREATE FUNCTION audit.write(
  action text, entity_type text, entity_id text, before jsonb, after jsonb, by_time boolean
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  who     text := nullif(current_setting('dawa.actor_type', true), '');
  person  uuid := nullif(current_setting('dawa.actor_id', true), '')::uuid;
  place   uuid := nullif(current_setting('dawa.pharmacy_id', true), '')::uuid;
  channel text := current_setting('dawa.channel', true);
  purpose text := CASE WHEN entity_type IN ('request', 'reservation') THEN 'activity' ELSE 'account' END;
BEGIN
  IF who IS NULL THEN
    RAISE EXCEPTION 'INV-14: a change of % without saying who makes it', entity_type
      USING ERRCODE = 'check_violation';
  END IF;
  -- Time has run out. Whoever came by at that moment has not done it.
  IF by_time THEN
    who := 'system'; person := NULL; place := NULL; channel := 'system';
  END IF;
  INSERT INTO audit.record (
    actor_type, actor_id, pharmacy_id, channel, action, entity_type, entity_id, before, after,
    correlation_id
  ) VALUES (
    who, audit.name_of(person, who, purpose), place, channel, write.action, write.entity_type,
    write.entity_id, write.before, write.after, current_setting('dawa.correlation_id')::uuid
  );
END $$;
--> statement-breakpoint
-- For what changes no row of the tables below, such as signing in.
CREATE FUNCTION audit.write_event(action text, entity_type text, person uuid, details jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM audit.write(
    action, entity_type,
    audit.name_of(person, (SELECT a.kind FROM identity.account a WHERE a.id = person), 'account'),
    NULL, details, false
  );
END $$;
--> statement-breakpoint
-- Arguments: what it is; "person" or "time", which has caused it; the columns to record.
CREATE FUNCTION audit.record_change() RETURNS trigger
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
  FROM unnest(TG_ARGV[2:]) AS c
  WHERE old_row -> c IS DISTINCT FROM new_row -> c;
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
CREATE TRIGGER request_audit AFTER INSERT OR DELETE ON discovery.request
  FOR EACH ROW EXECUTE FUNCTION audit.record_change('request', 'person', 'state');
--> statement-breakpoint
CREATE TRIGGER request_audit_step AFTER UPDATE OF state ON discovery.request
  FOR EACH ROW WHEN (NOT (
    NEW.state IN ('HOLDING', 'EXPIRED') OR (OLD.state = 'SATISFIED' AND NEW.state = 'CLOSED')))
  EXECUTE FUNCTION audit.record_change('request', 'person', 'state');
--> statement-breakpoint
-- The same steps that discovery.moved_in_time allows only after the time is over.
CREATE TRIGGER request_audit_time AFTER UPDATE OF state ON discovery.request
  FOR EACH ROW WHEN (
    NEW.state IN ('HOLDING', 'EXPIRED') OR (OLD.state = 'SATISFIED' AND NEW.state = 'CLOSED'))
  EXECUTE FUNCTION audit.record_change('request', 'time', 'state');
--> statement-breakpoint
CREATE TRIGGER reservation_audit AFTER INSERT OR DELETE OR UPDATE OF state ON reservation.reservation
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'reservation', 'person', 'state', 'request_id', 'pharmacy_id', 'decline_reason');
--> statement-breakpoint
CREATE TRIGGER pharmacy_audit AFTER INSERT OR UPDATE OR DELETE ON pharmacy.pharmacy
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'pharmacy', 'person', 'number', 'paused_at', 'paused_until', 'address_ckb', 'address_ar',
    'address_en', 'opens_at', 'closes_at', 'phone');
--> statement-breakpoint
CREATE TRIGGER staff_membership_audit AFTER INSERT OR UPDATE OR DELETE ON pharmacy.staff_membership
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'staff', 'person', 'pharmacy_id', 'role', 'ended_at');
--> statement-breakpoint
CREATE TRIGGER account_audit AFTER INSERT OR UPDATE OR DELETE ON identity.account
  FOR EACH ROW EXECUTE FUNCTION audit.record_change('account', 'person', 'kind', 'state');
--> statement-breakpoint
CREATE TRIGGER invitation_audit AFTER INSERT OR UPDATE OR DELETE ON identity.invitation
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'invitation', 'person', 'purpose', 'kind', 'role', 'pharmacy_id', 'used_at', 'revoked_at');
--> statement-breakpoint
CREATE TRIGGER passkey_audit AFTER INSERT OR DELETE ON identity.passkey
  FOR EACH ROW EXECUTE FUNCTION audit.record_change('passkey', 'person', 'algorithm');
--> statement-breakpoint
-- They run with the rights of the owner. Another role must not write records or work out codes.
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA audit FROM PUBLIC;
