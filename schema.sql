-- 배포 때 BAZE 가 이 파일을 D1 에 적용한다. 바꿀 때는 기존 표를 지우지 말고 더하기만 한다.
CREATE TABLE IF NOT EXISTS rate_limit (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);

-- 소유자가 /admin 에서 바꾸는 값(src/content.ts 의 settings). value 는 JSON. 없으면 content.ts 의 기본값.
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS polls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  author TEXT NOT NULL DEFAULT '',
  source_url TEXT,
  source_title TEXT,
  source_date TEXT,
  edition TEXT,
  issue_key TEXT,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS automatic_source ON polls(source_url);
CREATE UNIQUE INDEX IF NOT EXISTS automatic_issue ON polls(issue_key);
CREATE INDEX IF NOT EXISTS issue_day ON polls(edition);
CREATE TABLE IF NOT EXISTS daily_editions (
  day TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  next_try INTEGER NOT NULL
);

-- Material reserved for the next vacancy. Publishing copies the question into
-- polls exactly once; the source-linked positions remain here for the archive.
CREATE TABLE IF NOT EXISTS issue_pool (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  source_url TEXT UNIQUE,
  source_title TEXT,
  source_date TEXT,
  positions TEXT,
  priority INTEGER NOT NULL,
  CHECK (author<>'' OR (source_url IS NOT NULL AND positions IS NOT NULL AND json_valid(positions)))
);
CREATE INDEX IF NOT EXISTS pool_order ON issue_pool(priority, id);
CREATE INDEX IF NOT EXISTS pool_author ON issue_pool(author, id);

CREATE TABLE IF NOT EXISTS votes (
  poll_id INTEGER NOT NULL REFERENCES polls(id),
  voter TEXT NOT NULL,
  choice TEXT NOT NULL CHECK(choice IN ('yes','no')),
  region TEXT NOT NULL,
  opinion TEXT NOT NULL,
  opinion_group TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(poll_id,voter)
);
CREATE INDEX IF NOT EXISTS votes_round ON votes(poll_id,created_at);
CREATE INDEX IF NOT EXISTS votes_week ON votes(created_at,poll_id,choice);
CREATE INDEX IF NOT EXISTS votes_region ON votes(poll_id,region,choice);
CREATE INDEX IF NOT EXISTS votes_opinions ON votes(poll_id,choice,opinion_group);
CREATE INDEX IF NOT EXISTS votes_mine ON votes(poll_id,substr(voter,1,64));
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poll_id INTEGER NOT NULL REFERENCES polls(id),
  message TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS comments_poll ON comments(poll_id,hidden,id);
