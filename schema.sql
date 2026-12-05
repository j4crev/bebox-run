-- Declarative rodedb [sql] schema for bebox.run.
-- Verified offline by `bebox check` and `bebox plan`.

CREATE TABLE docs (
    id INT PRIMARY KEY,
    slug TEXT NOT NULL,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    body TEXT NOT NULL,
    snippet TEXT NOT NULL
);

CREATE INDEX idx_docs_category ON docs (category);
CREATE FULLTEXT INDEX idx_docs_body_fts ON docs (body);

-- Live transactional mirror target for `[state].accounts` (`[[sql.mirror]]`).
CREATE TABLE account_views (
    id INT PRIMARY KEY,
    data JSON NOT NULL
);
