-- A command that arrives twice is done once (NFR-REL-03, SAD §10.5). The row is written in the same
-- transaction as the change, so there is never one without the other.
CREATE TABLE kernel.command (
  account_id  uuid NOT NULL,
  key         uuid NOT NULL,
  -- Of the address and the body, to notice a key that is used for something else.
  fingerprint bytea NOT NULL,
  -- What the first one was told. Empty only until its transaction ends.
  answer      jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, key)
);
--> statement-breakpoint
CREATE INDEX command_created_at ON kernel.command (created_at);
