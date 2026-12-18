import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const dataDir = resolve(process.env.FEED_DATA_DIR || 'data');
export const refreshEdition = 2;

export function openDatabase() {
  mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(resolve(dataDir, 'feed.sqlite'));
  db.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY, category TEXT NOT NULL, url TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL, source TEXT NOT NULL, published TEXT NOT NULL,
      seen TEXT NOT NULL, rank INTEGER, stars INTEGER, starsToday INTEGER,
      language TEXT, points INTEGER, excerpt TEXT NOT NULL,
      persian TEXT, fingerprint TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS posts_seen ON posts(seen DESC, rank);
    CREATE INDEX IF NOT EXISTS posts_published ON posts(published DESC);
    CREATE INDEX IF NOT EXISTS posts_fingerprint ON posts(fingerprint);
    CREATE TABLE IF NOT EXISTS quality_picks (
      post_id TEXT PRIMARY KEY REFERENCES posts(id), added TEXT NOT NULL,
      focus TEXT NOT NULL, overview TEXT NOT NULL, usage TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS news_content (
      post_id TEXT PRIMARY KEY REFERENCES posts(id), document TEXT NOT NULL, checked TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS news_translations (
      post_id TEXT PRIMARY KEY REFERENCES posts(id), source_hash TEXT NOT NULL, result TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  return db;
}

export function setting(db, key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? JSON.parse(row.value) : null;
}

export function setSetting(db, key, value) {
  db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(key, JSON.stringify(value));
}

export function claimRefresh(db, mode, now, stamp) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const lease = setting(db, 'lease');
    const previous = setting(db, 'status');
    const lastAttempt = previous?.attempted ? new Date(previous.attempted) : null;
    const engine = process.env.FEED_TRANSLATE === 'off' ? 'off' : process.env.FEED_ARTICLE_ENGINE || 'local';
    const sameEngine = previous?.engine === engine && previous.edition === refreshEdition;
    const completedToday = sameEngine && previous?.day === stamp && previous.failed.length === 0
      && !['pending', 'partial', 'unavailable'].includes(previous.translation);
    const recentlyTried = sameEngine && lastAttempt && now - lastAttempt < 30 * 60_000;
    let result = 'started';
    if (lease && lease.expires > now.toISOString()) result = 'running';
    else if (mode === 'due' && (completedToday || recentlyTried)) result = 'skipped';
    if (result === 'started') {
      setSetting(db, 'lease', { id: crypto.randomUUID(), expires: new Date(+now + 10 * 60_000).toISOString() });
    }
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function persistRefresh(db, leaseId, posts, status, complete = true) {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (setting(db, 'lease')?.id !== leaseId) {
      db.exec('ROLLBACK');
      return;
    }
    const save = db.prepare(`INSERT INTO posts
      (id,category,url,title,source,published,seen,rank,stars,starsToday,language,points,excerpt,persian,fingerprint)
      VALUES ($id,$category,$url,$title,$source,$published,$seen,$rank,$stars,$starsToday,$language,$points,$excerpt,$persian,$fingerprint)
      ON CONFLICT(id) DO UPDATE SET
        category=excluded.category, source=excluded.source, title=excluded.title,
        seen=excluded.seen, rank=excluded.rank, stars=excluded.stars,
        starsToday=excluded.starsToday, language=excluded.language,
        points=coalesce(excluded.points,posts.points), excerpt=excluded.excerpt,
        persian=coalesce(excluded.persian,posts.persian), fingerprint=excluded.fingerprint
      WHERE excluded.seen >= posts.seen
        AND (excluded.source != 'Hacker News' OR posts.source = 'Hacker News')`);
    const saveNews = db.prepare(`INSERT INTO news_content (post_id,document,checked) VALUES (?,?,?)
      ON CONFLICT(post_id) DO UPDATE SET document=excluded.document,checked=excluded.checked`);
    for (const post of posts) {
      const { news, newsChecked, ...fields } = post;
      if (save.run(fields).changes && news) saveNews.run(post.id, JSON.stringify(news), newsChecked || post.seen);
    }
    setSetting(db, 'status', status);
    if (complete) setSetting(db, 'lease', null);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
