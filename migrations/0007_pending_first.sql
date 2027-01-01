UPDATE developers SET attempted=1 WHERE attempted=0 AND profile IS NOT NULL;
