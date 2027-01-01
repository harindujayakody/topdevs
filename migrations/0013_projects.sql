ALTER TABLE developers ADD COLUMN repos TEXT;
-- Refresh the owners of starred projects first, most stars first, so the list fills within hours.
UPDATE developers SET attempted=-(profile->>'total_stars') WHERE profile->>'total_stars'>=20;
