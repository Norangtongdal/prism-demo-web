-- PRISM 시연 웹 DB
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  nickname TEXT NOT NULL UNIQUE COLLATE NOCASE,
  consents TEXT,
  consent_version TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  article TEXT NOT NULL,
  user_id TEXT,
  nickname TEXT NOT NULL,
  body TEXT NOT NULL,
  seed INTEGER NOT NULL DEFAULT 0,
  from_draft INTEGER NOT NULL DEFAULT 0,
  draft_edited INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  edited_at TEXT,
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_comments_article ON comments(article, deleted_at, hidden);

CREATE TABLE IF NOT EXISTS thoughts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  article TEXT NOT NULL,
  mode TEXT NOT NULL,
  answers TEXT,
  draft_initial TEXT,
  draft_final TEXT,
  draft_source TEXT,
  draft_form INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT,
  article TEXT,
  step TEXT,
  action TEXT,
  value TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 의견 지도: 댓글이 바뀔 때마다 AI가 처음부터 다시 묶은 결과
CREATE TABLE IF NOT EXISTS map_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  article TEXT NOT NULL,
  signature TEXT NOT NULL,
  status TEXT NOT NULL,           -- running | done | failed
  comment_ids TEXT,
  result TEXT,
  error TEXT,
  model TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_map_runs_article ON map_runs(article, status, id);
