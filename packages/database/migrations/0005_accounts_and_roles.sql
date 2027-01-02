CREATE SCHEMA identity;
--> statement-breakpoint
-- INV-17: an account is exactly one kind. A patient's account never has a name.
CREATE TABLE identity.account (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind       text NOT NULL CHECK (kind IN ('patient', 'staff', 'admin', 'researcher')),
  name       text CHECK (length(name) BETWEEN 1 AND 60),
  state      text NOT NULL DEFAULT 'ACTIVE' CHECK (state IN ('ACTIVE', 'SUSPENDED')),
  -- Made by the demo, where anyone can be anyone. Never in one database with real accounts.
  is_demo    boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, kind),
  CONSTRAINT patients_have_no_name CHECK ((kind = 'patient') = (name IS NULL))
);
--> statement-breakpoint
CREATE FUNCTION identity.demo_stays_apart() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Two first accounts at the same moment must not miss each other.
  PERFORM pg_advisory_xact_lock(hashtext('identity.demo_stays_apart'));
  IF EXISTS (SELECT 1 FROM identity.account a WHERE a.is_demo <> NEW.is_demo) THEN
    RAISE EXCEPTION 'Demo accounts and real accounts cannot share a database'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER account_demo_apart BEFORE INSERT OR UPDATE OF is_demo ON identity.account
  FOR EACH ROW EXECUTE FUNCTION identity.demo_stays_apart();
--> statement-breakpoint
CREATE FUNCTION identity.kind_is_final() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'INV-17: the kind of an account cannot change' USING ERRCODE = 'check_violation';
END $$;
--> statement-breakpoint
CREATE TRIGGER account_kind_final BEFORE UPDATE OF kind ON identity.account
  FOR EACH ROW WHEN (NEW.kind <> OLD.kind) EXECUTE FUNCTION identity.kind_is_final();
--> statement-breakpoint
CREATE TABLE identity.patient_profile (
  account_id         uuid PRIMARY KEY,
  kind               text NOT NULL DEFAULT 'patient' CHECK (kind = 'patient'),
  -- FR-ACC-009: that the person said so, never a date of birth.
  confirmed_adult_at timestamptz NOT NULL,
  FOREIGN KEY (account_id, kind) REFERENCES identity.account (id, kind)
);
--> statement-breakpoint
-- FR-ACC-008: which text was accepted, and when.
CREATE TABLE identity.acceptance (
  account_id  uuid NOT NULL REFERENCES identity.account (id),
  document    text NOT NULL CHECK (document IN ('privacy', 'terms')),
  version     text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, document, version)
);
--> statement-breakpoint
CREATE TABLE pharmacy.staff_membership (
  pharmacy_id uuid NOT NULL REFERENCES pharmacy.pharmacy (id),
  account_id  uuid NOT NULL,
  kind        text NOT NULL DEFAULT 'staff' CHECK (kind = 'staff'),
  role        text NOT NULL CHECK (role IN ('ASSISTANT', 'PHARMACIST', 'OWNER')),
  joined_at   timestamptz NOT NULL DEFAULT now(),
  ended_at    timestamptz CHECK (ended_at >= joined_at),
  PRIMARY KEY (pharmacy_id, account_id),
  FOREIGN KEY (account_id, kind) REFERENCES identity.account (id, kind)
);
--> statement-breakpoint
CREATE INDEX staff_membership_by_account ON pharmacy.staff_membership (account_id);
--> statement-breakpoint
-- INV-16: at most one owner (index), and at least one as soon as there are staff (trigger).
CREATE UNIQUE INDEX inv16_one_owner
  ON pharmacy.staff_membership (pharmacy_id) WHERE role = 'OWNER' AND ended_at IS NULL;
--> statement-breakpoint
CREATE FUNCTION pharmacy.staff_have_an_owner() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  place uuid := CASE WHEN TG_OP = 'DELETE' THEN OLD.pharmacy_id ELSE NEW.pharmacy_id END;
BEGIN
  -- One at a time: the owner cannot leave while somebody else joins.
  PERFORM 1 FROM pharmacy.pharmacy p WHERE p.id = place FOR NO KEY UPDATE;
  IF EXISTS (SELECT 1 FROM pharmacy.staff_membership m
             WHERE m.pharmacy_id = place AND m.ended_at IS NULL)
     AND NOT EXISTS (SELECT 1 FROM pharmacy.staff_membership m
                     WHERE m.pharmacy_id = place AND m.ended_at IS NULL AND m.role = 'OWNER') THEN
    RAISE EXCEPTION 'INV-16: a pharmacy with staff needs an owner' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER staff_membership_owner AFTER INSERT OR UPDATE OR DELETE
  ON pharmacy.staff_membership DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION pharmacy.staff_have_an_owner();
--> statement-breakpoint
-- FR-ACC-025: a single-use code, bound to a kind and, for staff, to a role and a pharmacy.
CREATE TABLE identity.invitation (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash   text NOT NULL UNIQUE CHECK (code_hash ~ '^[A-Za-z0-9_-]{43}$'),
  purpose     text NOT NULL CHECK (purpose IN ('JOIN', 'NEW_DEVICE')),
  kind        text NOT NULL CHECK (kind IN ('patient', 'staff', 'admin')),
  -- The ID the new account will have, or the account that gets a new device.
  account_id  uuid NOT NULL,
  name        text CHECK (length(name) BETWEEN 1 AND 60),
  role        text CHECK (role IN ('ASSISTANT', 'PHARMACIST', 'OWNER')),
  pharmacy_id uuid REFERENCES pharmacy.pharmacy (id),
  -- Only the command that invites an administrator leaves this empty.
  issued_by   uuid REFERENCES identity.account (id),
  issued_at   timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz,
  revoked_at  timestamptz,
  CONSTRAINT invitation_lasts_a_week_at_most
    CHECK (expires_at > issued_at AND expires_at <= issued_at + interval '168 hours'),
  CONSTRAINT invitation_used_in_time CHECK (used_at < expires_at),
  CONSTRAINT invitation_ends_once CHECK (used_at IS NULL OR revoked_at IS NULL),
  CONSTRAINT invitation_names_no_patient CHECK ((kind = 'patient') = (name IS NULL)),
  CONSTRAINT invitation_of_staff CHECK (
    (kind = 'staff' AND purpose = 'JOIN') = (role IS NOT NULL)
    AND (kind = 'staff') = (pharmacy_id IS NOT NULL)),
  CONSTRAINT invitation_of_patients_joins CHECK (kind <> 'patient' OR purpose = 'JOIN'),
  CONSTRAINT invitation_has_an_issuer CHECK (issued_by IS NOT NULL OR kind = 'admin')
);
--> statement-breakpoint
CREATE UNIQUE INDEX one_open_invitation_per_account ON identity.invitation (account_id)
  WHERE used_at IS NULL AND revoked_at IS NULL;
--> statement-breakpoint
CREATE FUNCTION identity.invitation_is_single_use() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'FR-ACC-025: this invitation has already ended' USING ERRCODE = 'check_violation';
END $$;
--> statement-breakpoint
CREATE TRIGGER invitation_single_use BEFORE UPDATE ON identity.invitation
  FOR EACH ROW WHEN (OLD.used_at IS NOT NULL OR OLD.revoked_at IS NOT NULL)
  EXECUTE FUNCTION identity.invitation_is_single_use();
--> statement-breakpoint
-- ADR-0009: only the SHA-256 of a session's token is stored.
CREATE TABLE identity.session (
  id             text PRIMARY KEY,
  account_id     uuid NOT NULL REFERENCES identity.account (id),
  created_at     timestamptz NOT NULL,
  expires_at     timestamptz NOT NULL,
  last_active_at timestamptz NOT NULL,
  mfa            text CHECK (mfa IN ('pending', 'verified')),
  metadata       jsonb
);
--> statement-breakpoint
CREATE INDEX session_by_account ON identity.session (account_id);
--> statement-breakpoint
CREATE INDEX session_by_end ON identity.session (expires_at);
--> statement-breakpoint
CREATE TABLE identity.passkey (
  id           text PRIMARY KEY,
  account_id   uuid NOT NULL REFERENCES identity.account (id),
  user_handle  text NOT NULL,
  public_key   text NOT NULL,
  algorithm    text NOT NULL CHECK (algorithm IN ('ES256', 'RS256', 'EdDSA')),
  counter      bigint NOT NULL CHECK (counter >= 0),
  transports   text[],
  created_at   timestamptz NOT NULL,
  last_used_at timestamptz
);
--> statement-breakpoint
CREATE INDEX passkey_by_account ON identity.passkey (account_id, created_at);
--> statement-breakpoint
CREATE TABLE identity.passkey_challenge (
  id          text PRIMARY KEY,
  type        text NOT NULL CHECK (type IN ('registration', 'authentication')),
  -- No reference: a person who is joining has no account yet.
  account_id  uuid,
  user_handle text,
  created_at  timestamptz NOT NULL,
  expires_at  timestamptz NOT NULL
);
--> statement-breakpoint
CREATE INDEX passkey_challenge_by_end ON identity.passkey_challenge (expires_at);
--> statement-breakpoint
-- Requests from before there were accounts belong to demo patients.
INSERT INTO identity.account (id, kind, is_demo)
SELECT patient_id, 'patient', true FROM discovery.request
UNION SELECT patient_id, 'patient', true FROM reservation.reservation;
--> statement-breakpoint
INSERT INTO identity.patient_profile (account_id, confirmed_adult_at)
SELECT id, created_at FROM identity.account;
--> statement-breakpoint
ALTER TABLE discovery.request ADD CONSTRAINT request_of_a_patient
  FOREIGN KEY (patient_id) REFERENCES identity.patient_profile (account_id);
--> statement-breakpoint
ALTER TABLE reservation.reservation ADD CONSTRAINT reservation_of_a_patient
  FOREIGN KEY (patient_id) REFERENCES identity.patient_profile (account_id);
--> statement-breakpoint
-- FR-PHA-036: every action of a pharmacy has a person. Older rows have none.
ALTER TABLE discovery.response ADD COLUMN answered_by uuid REFERENCES identity.account (id);
--> statement-breakpoint
ALTER TABLE reservation.reservation
  ADD COLUMN confirmed_by uuid REFERENCES identity.account (id),
  ADD COLUMN declined_by  uuid REFERENCES identity.account (id),
  ADD COLUMN collected_by uuid REFERENCES identity.account (id);
--> statement-breakpoint
ALTER TABLE pharmacy.pharmacy ADD COLUMN paused_by uuid REFERENCES identity.account (id);
--> statement-breakpoint
-- The lock makes the removal of a member wait for what that person is just doing, and the other
-- way round: after a removal nothing more can come from them.
CREATE FUNCTION pharmacy.require_member(person uuid, place uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM 1 FROM pharmacy.staff_membership m
  WHERE m.account_id = person AND m.pharmacy_id = place AND m.ended_at IS NULL FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'FR-PHA-036: only a member of this pharmacy can do this'
      USING ERRCODE = 'check_violation';
  END IF;
END $$;
--> statement-breakpoint
CREATE FUNCTION discovery.answer_by_member() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pharmacy.require_member(NEW.answered_by, NEW.pharmacy_id);
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER response_who_acts BEFORE INSERT ON discovery.response
  FOR EACH ROW EXECUTE FUNCTION discovery.answer_by_member();
--> statement-breakpoint
CREATE FUNCTION reservation.step_by_member() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state = 'CONFIRMED' THEN
    PERFORM pharmacy.require_member(NEW.confirmed_by, NEW.pharmacy_id);
  ELSIF NEW.state = 'DECLINED' THEN
    PERFORM pharmacy.require_member(NEW.declined_by, NEW.pharmacy_id);
  ELSIF NEW.state = 'COLLECTED' THEN
    PERFORM pharmacy.require_member(NEW.collected_by, NEW.pharmacy_id);
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER reservation_who_acts BEFORE UPDATE OF state ON reservation.reservation
  FOR EACH ROW WHEN (NEW.state <> OLD.state) EXECUTE FUNCTION reservation.step_by_member();
--> statement-breakpoint
CREATE FUNCTION pharmacy.pause_by_member() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pharmacy.require_member(NEW.paused_by, NEW.id);
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER pharmacy_who_acts BEFORE UPDATE OF paused_at ON pharmacy.pharmacy
  FOR EACH ROW WHEN (NEW.paused_at IS NOT NULL) EXECUTE FUNCTION pharmacy.pause_by_member();
