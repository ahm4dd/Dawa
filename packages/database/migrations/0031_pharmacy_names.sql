-- FR-PHA-001: what a pharmacy is called, who answers for it and where it is. Patients read the trade
-- name. The rest is from its papers, and like the licence it changes only after a new check (INV-18).
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE pharmacy.pharmacy
  ADD COLUMN trade_name_ckb text,
  ADD COLUMN trade_name_ar  text,
  ADD COLUMN trade_name_en  text,
  ADD COLUMN legal_name     text,
  -- DR-01: the responsible pharmacist, and the number in the register of the syndicate.
  ADD COLUMN owner_name     text,
  ADD COLUMN syndicate_no   text,
  ADD COLUMN district       text,
  -- Degrees (WGS 84). The distance to a patient is measured to here (FR-REQ-020, #87).
  ADD COLUMN latitude       double precision,
  ADD COLUMN longitude      double precision,
  -- So that the audit record says that the pharmacist or the number changed, but not who it is.
  ADD COLUMN owner_changed_at timestamptz;
--> statement-breakpoint
COMMENT ON COLUMN pharmacy.pharmacy.owner_name IS 'Personal: the name of a pharmacist. For administrators only.';
--> statement-breakpoint
COMMENT ON COLUMN pharmacy.pharmacy.syndicate_no IS 'Personal: belongs to a pharmacist. For administrators only.';
--> statement-breakpoint
-- Until now everybody called them by their number, so nothing is invented here.
UPDATE pharmacy.pharmacy SET
  trade_name_ckb = 'دەرمانخانەی ژمارە ' || number,
  trade_name_ar  = 'الصيدلية رقم ' || number,
  trade_name_en  = 'Pharmacy ' || number;
--> statement-breakpoint
ALTER TABLE pharmacy.pharmacy
  ALTER COLUMN trade_name_ckb SET NOT NULL,
  ALTER COLUMN trade_name_ar  SET NOT NULL,
  ALTER COLUMN trade_name_en  SET NOT NULL,
  ADD CONSTRAINT pharmacy_trade_name_check CHECK (
    char_length(btrim(trade_name_ckb)) BETWEEN 1 AND 80
    AND char_length(btrim(trade_name_ar)) BETWEEN 1 AND 80
    AND char_length(btrim(trade_name_en)) BETWEEN 1 AND 80),
  -- The first pharmacies have none of it.
  ADD CONSTRAINT pharmacy_papers_whole_check CHECK (
    num_nonnulls(legal_name, owner_name, syndicate_no, district, latitude, longitude) IN (0, 6)),
  ADD CONSTRAINT pharmacy_papers_text_check CHECK (
    btrim(legal_name) <> '' AND btrim(owner_name) <> '' AND btrim(syndicate_no) <> ''
    AND btrim(district) <> ''),
  ADD CONSTRAINT pharmacy_place_check CHECK (
    latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION pharmacy.licence_rules() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  other_licence boolean;
  other_papers  boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.state <> 'PENDING' THEN
      RAISE EXCEPTION 'INV-21: a new pharmacy has to be checked first' USING ERRCODE = 'check_violation';
    END IF;
    NEW.owner_changed_at := NULL;
    RETURN NEW;
  END IF;
  other_licence := (NEW.licence_no, NEW.licence_authority, NEW.licence_expires_on)
    IS DISTINCT FROM (OLD.licence_no, OLD.licence_authority, OLD.licence_expires_on);
  other_papers := (NEW.legal_name, NEW.owner_name, NEW.syndicate_no, NEW.district, NEW.latitude,
      NEW.longitude)
    IS DISTINCT FROM (OLD.legal_name, OLD.owner_name, OLD.syndicate_no, OLD.district, OLD.latitude,
      OLD.longitude);
  -- Only the command after which a person has read the new paper sets this (SAD §10.3).
  IF (other_licence OR other_papers)
    AND coalesce(current_setting('dawa.licence_checked', true), '') <> 'yes'
  THEN
    RAISE EXCEPTION 'INV-18: a licence, a legal name and a place change only after a new check'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.state = 'VERIFIED' AND (other_licence OR OLD.state <> 'VERIFIED')
    AND NEW.licence_expires_on < pharmacy.today()
  THEN
    RAISE EXCEPTION 'INV-21: this licence has ended' USING ERRCODE = 'check_violation';
  END IF;
  -- DR-01: nobody can have checked who answers for it if that is not written down.
  IF NEW.state = 'VERIFIED' AND OLD.state = 'PENDING' AND NEW.legal_name IS NULL THEN
    RAISE EXCEPTION 'INV-21: this pharmacy has no legal name and no pharmacist'
      USING ERRCODE = 'check_violation';
  END IF;
  -- Nobody else writes it, so the record never tells of a change that did not happen.
  NEW.owner_changed_at := CASE
    WHEN (NEW.owner_name, NEW.syndicate_no) IS DISTINCT FROM (OLD.owner_name, OLD.syndicate_no)
      THEN clock_timestamp()
    ELSE OLD.owner_changed_at
  END;
  RETURN NEW;
END $$;
--> statement-breakpoint
DROP TRIGGER pharmacy_audit ON pharmacy.pharmacy;
--> statement-breakpoint
-- Without the name of the pharmacist, which would stay there when it has long gone from the table.
CREATE TRIGGER pharmacy_audit AFTER INSERT OR UPDATE OR DELETE ON pharmacy.pharmacy
  FOR EACH ROW EXECUTE FUNCTION audit.record_change(
    'pharmacy', 'person', 'number', 'state', 'state_reason', 'licence_no', 'licence_authority',
    'licence_expires_on', 'decided_at', 'decided_by:decided_at', 'paused_at', 'paused_until',
    'trade_name_ckb', 'trade_name_ar', 'trade_name_en', 'legal_name', 'syndicate_no', 'district',
    'latitude', 'longitude', 'owner_changed_at', 'address_ckb', 'address_ar', 'address_en', 'phone', 'hours_changed_at',
    'hours_changed_by:hours_changed_at');
