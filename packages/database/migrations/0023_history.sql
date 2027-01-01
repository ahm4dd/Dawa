-- FR-ACC-020: how many days back patients see their requests. It only says what is shown. What is
-- deleted, and when, is P-19 (issue 62). The migration that brings P-19 must also refuse a P-18a that
-- is longer, because nobody can be shown what is no longer theirs.
INSERT INTO admin.parameter (id, standard, least, most, unit, mode) VALUES
  ('P-18a', 90, 30, 365, 'days', 'LIVE');
--> statement-breakpoint
SELECT admin.add_parameters('0023');
