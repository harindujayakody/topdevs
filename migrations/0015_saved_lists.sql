-- Finished lists, so visitors read a copy instead of scanning everyone. Part 0 is the claim that one request at a time takes to rebuild.
CREATE TABLE saved(path TEXT NOT NULL,part INTEGER NOT NULL,at INTEGER NOT NULL,body TEXT,PRIMARY KEY(path,part)) WITHOUT ROWID;
