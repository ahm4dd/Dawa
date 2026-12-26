-- One place for the limits and times of SRS Appendix B (FR-ADM-020 to 022, INV-06, SAD §10.7).
CREATE SCHEMA admin;
--> statement-breakpoint
-- Only parameters that something uses. A later migration adds its own and calls admin.add_parameters.
-- A `standard` that was released never changes: old versions would change their meaning (INV-06).
CREATE TABLE admin.parameter (
  id       text PRIMARY KEY CHECK (id ~ '^P-\d+\w*$'),
  standard integer NOT NULL,
  least    integer NOT NULL,
  most     integer NOT NULL,
  unit     text NOT NULL,
  mode     text NOT NULL CHECK (mode IN ('LIVE', 'FIXED')),
  CHECK (standard BETWEEN least AND most)
);
--> statement-breakpoint
CREATE TABLE admin.parameter_set (
  version    integer PRIMARY KEY,
  "values"   jsonb NOT NULL,
  -- What is new in this version, written by the trigger: {"P-04": {"from": 120, "to": 90}}.
  changes    jsonb NOT NULL,
  -- Nobody, if an update of the application has brought new parameters.
  changed_by uuid REFERENCES identity.account (id),
  reason     text NOT NULL CHECK (length(btrim(reason)) BETWEEN 3 AND 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT parameter_set_has_author CHECK (changed_by IS NOT NULL OR reason ~ '^Migration \d{4}$')
);
--> statement-breakpoint
CREATE FUNCTION admin.check_parameter_set() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  old_values jsonb := '{}';
  latest     integer := 0;
  wrong      text;
BEGIN
  SELECT s.version, s."values" INTO latest, old_values
  FROM admin.parameter_set s ORDER BY s.version DESC LIMIT 1;
  IF NEW.version <> coalesce(latest, 0) + 1 THEN
    RAISE EXCEPTION 'FR-ADM-022: version % does not follow %', NEW.version, coalesce(latest, 0)
      USING ERRCODE = 'check_violation', CONSTRAINT = 'parameter_set_order';
  END IF;
  SELECT string_agg(coalesce(p.id, v.key), ', ') INTO wrong
  FROM admin.parameter p FULL JOIN jsonb_each(NEW."values") v ON v.key = p.id
  WHERE p.id IS NULL OR v.key IS NULL OR CASE
    WHEN jsonb_typeof(v.value) <> 'number' THEN true
    ELSE v.value::numeric NOT BETWEEN p.least AND p.most OR v.value::numeric % 1 <> 0 END;
  IF wrong IS NOT NULL THEN
    RAISE EXCEPTION 'FR-ADM-020: outside the allowed range: %', wrong
      USING ERRCODE = 'check_violation', CONSTRAINT = 'parameter_range';
  END IF;
  -- The rules between parameters, below the table of Appendix B.
  IF (NEW."values" -> 'P-22')::int >= (NEW."values" -> 'P-03')::int
    OR (NEW."values" -> 'P-67')::int >= (NEW."values" -> 'P-22')::int
  THEN
    RAISE EXCEPTION 'FR-ADM-020: these values do not fit together: P-67 < P-22 < P-03'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'parameters_fit_together';
  END IF;
  SELECT jsonb_object_agg(v.key, jsonb_build_object('from', old_values -> v.key, 'to', v.value))
  INTO NEW.changes
  FROM jsonb_each(NEW."values") v
  WHERE old_values -> v.key IS DISTINCT FROM v.value;
  IF NEW.changes IS NULL THEN
    RAISE EXCEPTION 'FR-ADM-022: a version without a change'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'parameter_set_changes';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER check_values BEFORE INSERT ON admin.parameter_set
  FOR EACH ROW EXECUTE FUNCTION admin.check_parameter_set();
--> statement-breakpoint
CREATE FUNCTION admin.refuse_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'INV-06: a version of the parameters never changes'
    USING ERRCODE = 'check_violation', CONSTRAINT = 'parameter_set_immutable';
END $$;
--> statement-breakpoint
CREATE TRIGGER never_changes BEFORE UPDATE OR DELETE OR TRUNCATE ON admin.parameter_set
  FOR EACH STATEMENT EXECUTE FUNCTION admin.refuse_change();
--> statement-breakpoint
-- For migrations: the next version, with the values in force and the standard of what is new.
-- If the values in force break a new rule, the migration fails and has to decide what happens.
CREATE FUNCTION admin.add_parameters(migration text) RETURNS void
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  PERFORM pg_catalog.set_config('dawa.actor_type', 'system', true),
          pg_catalog.set_config('dawa.channel', 'system', true),
          pg_catalog.set_config('dawa.correlation_id', pg_catalog.gen_random_uuid()::text, true);
  INSERT INTO admin.parameter_set (version, "values", changes, reason)
  SELECT coalesce(max(s.version), 0) + 1,
         (SELECT jsonb_object_agg(p.id, p.standard) FROM admin.parameter p)
           || coalesce((SELECT l."values" FROM admin.parameter_set l
                        ORDER BY l.version DESC LIMIT 1), '{}'),
         '{}', 'Migration ' || migration
  FROM admin.parameter_set s;
  PERFORM pg_catalog.set_config('dawa.actor_type', '', true);
END $$;
--> statement-breakpoint
INSERT INTO admin.parameter (id, standard, least, most, unit, mode) VALUES
  ('P-03', 60, 15, 240, 'min', 'FIXED'),
  ('P-04', 120, 30, 240, 'min', 'FIXED'),
  ('P-11', 5, 1, 20, 'count', 'LIVE'),
  ('P-22', 10, 3, 30, 'min', 'FIXED'),
  ('P-23', 10, 1, 50, 'packs', 'LIVE'),
  ('P-34', 30, 7, 90, 'days', 'LIVE'),
  ('P-35', 3, 1, 5, 'count', 'LIVE'),
  ('P-63', 20, 10, 60, 'min', 'FIXED'),
  ('P-66', 3, 0, 5, 'count', 'FIXED'),
  ('P-67', 2, 1, 5, 'min', 'LIVE');
--> statement-breakpoint
SELECT admin.add_parameters('0009');
--> statement-breakpoint
CREATE TRIGGER audit AFTER INSERT ON admin.parameter_set
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'parameters', 'person', 'version', 'changes', 'reason');
--> statement-breakpoint
-- INV-06: from which version an entity takes its fixed values. Everything so far used the first.
ALTER TABLE discovery.request
  ADD COLUMN param_version integer NOT NULL DEFAULT 1 REFERENCES admin.parameter_set (version),
  DROP CONSTRAINT request_reopened_check,
  ADD CONSTRAINT request_reopened_check CHECK (reopened BETWEEN 0 AND 5);
--> statement-breakpoint
ALTER TABLE discovery.request ALTER COLUMN param_version DROP DEFAULT;
--> statement-breakpoint
ALTER TABLE reservation.reservation
  ADD COLUMN param_version integer NOT NULL DEFAULT 1 REFERENCES admin.parameter_set (version);
--> statement-breakpoint
ALTER TABLE reservation.reservation ALTER COLUMN param_version DROP DEFAULT;
--> statement-breakpoint
-- The database keeps the end of the allowed range. The value in force is checked by the application.
ALTER TABLE discovery.request_line
  DROP CONSTRAINT request_line_quantity_check,
  ADD CONSTRAINT request_line_quantity_check CHECK (quantity BETWEEN 1 AND 50);
