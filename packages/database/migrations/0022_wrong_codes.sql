-- FR-RES-021: how many wrong pickup codes one member of staff may enter in 15 minutes. The attempts are
-- counted by the server, not here: a refused command is undone, and its count would be undone with it.
INSERT INTO admin.parameter (id, standard, least, most, unit, mode) VALUES
  ('P-27', 5, 3, 20, 'count', 'LIVE');
--> statement-breakpoint
SELECT admin.add_parameters('0022');
