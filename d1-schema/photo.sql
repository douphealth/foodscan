-- Two small tables for the photo route. Without them the route refuses every photo (reason "counter").
CREATE TABLE IF NOT EXISTS photo_budget (day TEXT PRIMARY KEY, n INTEGER NOT NULL, calls INTEGER NOT NULL);
-- who: 16 hex characters made from the address, a secret and the date; rows of past days are deleted with the first photo of a new day
CREATE TABLE IF NOT EXISTS photo_visitor (day TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, next_ms INTEGER NOT NULL, PRIMARY KEY (day, who)) WITHOUT ROWID;
