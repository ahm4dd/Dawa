-- Alerts on a locked phone (FR-NOT-011, FR-NOT-013, FR-NOT-014, ADR-0020). A device belongs to the account
-- of a person and not to one pharmacy, because a browser has one address for alerts (CR-37).
-- The references lock the accounts for a moment.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
CREATE SCHEMA notify;
--> statement-breakpoint
CREATE TABLE notify.target (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id        uuid NOT NULL REFERENCES identity.account (id),
  endpoint          text NOT NULL UNIQUE CHECK (length(endpoint) <= 1000),
  p256dh            text NOT NULL CHECK (length(p256dh) <= 100),
  auth              text NOT NULL CHECK (length(auth) <= 40),
  server_key        text NOT NULL CHECK (length(server_key) <= 100),
  device            text CHECK (length(device) <= 100),
  created_at        timestamptz NOT NULL,
  last_confirmed_at timestamptz,
  broken_at         timestamptz
);
--> statement-breakpoint
CREATE INDEX target_by_account ON notify.target (account_id, created_at);
--> statement-breakpoint
COMMENT ON COLUMN notify.target.account_id IS 'Personal: whose device it is.';
--> statement-breakpoint
COMMENT ON COLUMN notify.target.endpoint IS
  'Personal and secret: the address of one browser at a push service. To be encrypted before production (SRS 9.2).';
--> statement-breakpoint
COMMENT ON COLUMN notify.target.p256dh IS 'Secret: the key of the browser. To be encrypted before production.';
--> statement-breakpoint
COMMENT ON COLUMN notify.target.auth IS 'Secret: the key of the browser. To be encrypted before production.';
--> statement-breakpoint
COMMENT ON COLUMN notify.target.device IS 'Personal: browser and system, such as "Chrome, Android".';
--> statement-breakpoint
-- One alert to one device. It holds no text, and only the SHA-256 of the receipt.
CREATE TABLE notify.delivery (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_id    uuid NOT NULL REFERENCES notify.target (id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('TEST')),
  receipt_hash text UNIQUE,
  created_at   timestamptz NOT NULL,
  expires_at   timestamptz NOT NULL CHECK (expires_at > created_at),
  sent_at      timestamptz,
  failed_at    timestamptz,
  failure      text CHECK (length(failure) <= 60),
  confirmed_at timestamptz,
  CHECK ((failed_at IS NULL) = (failure IS NULL))
);
--> statement-breakpoint
-- A device has one test, the newest. The page shows how it ended.
CREATE UNIQUE INDEX delivery_one_test ON notify.delivery (target_id) WHERE kind = 'TEST';
