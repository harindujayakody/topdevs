-- The owner asked for a clean start: racing begins with the week of 31 December 2026.
DELETE FROM weekly WHERE week<'2026-12-28';
DELETE FROM weeks WHERE week<'2026-12-28';
