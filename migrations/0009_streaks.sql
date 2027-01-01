-- Movement now comes from this week's activity, so the saved places are not needed.
ALTER TABLE developers DROP COLUMN was;
-- Fetch everyone again for their streaks, after the people still waiting for stats.
UPDATE developers SET attempted=1 WHERE profile IS NOT NULL;
-- The first race counts from 31 December, so drop what was counted from the 28th and start over.
DELETE FROM weekly WHERE week='2026-12-28';
UPDATE weeks SET after=0,tries=0 WHERE week='live';
