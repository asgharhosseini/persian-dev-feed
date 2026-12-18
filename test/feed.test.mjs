import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { canonicalUrl, parseFeed, parseTrending } from '../src/sources.mjs';
import { seedQuality } from '../src/quality.mjs';

const directory = mkdtempSync(join(tmpdir(), 'persian-dev-feed-test-'));
process.env.FEED_DATA_DIR = directory;
const { claimRefresh, openDatabase, persistRefresh, refreshEdition, setting } = await import('../src/db.mjs');
const { translatePost } = await import('../src/translate.mjs');
after(() => rmSync(directory, { recursive: true, force: true }));

const stamp = '2026-01-03T08:00:00.000Z';
const github = { name: 'GitHub Trending', category: 'github', url: 'https://github.com/trending', limit: 3 };
const repoHtml = `<article class="Box-row"><h2><a href="/org/app">org / app</a></h2>
  <p>Example developer CLI.</p><span itemprop="programmingLanguage">Rust</span>
  <a href="/org/app/stargazers">1,234</a><span class="float-sm-right">21 stars today</span></article>`;

test('reads Trending rank, repository path and actual star counts', () => {
  const [repo] = parseTrending(repoHtml, github, stamp);
  assert.equal(repo.title, 'org/app');
  assert.equal(repo.rank, 1);
  assert.equal(repo.stars, 1234);
  assert.equal(repo.starsToday, 21);
  assert.equal(repo.language, 'Rust');
});

test('reads RSS and Atom links and removes tracking parameters', () => {
  const source = { name: 'Example', category: 'programming', url: 'https://example.org/feed', limit: 3 };
  const rss = '<rss><channel><item><title>Xcode release</title><link>https://example.org/a?utm_source=rss&amp;ref=updates</link><description><![CDATA[<p>A &amp; B.</p>]]></description></item></channel></rss>';
  const atom = '<feed><entry><title>Xcode release</title><link rel="self" href="/entry"/><link href="/a?ref=updates"/><summary>Release details</summary></entry></feed>';
  const [item] = parseFeed(rss, source, stamp);
  assert.equal(item.category, 'mobile');
  assert.equal(item.excerpt, 'A & B.');
  assert.equal(item.id, parseFeed(atom, source, stamp)[0].id);
  assert.equal(canonicalUrl('javascript:void(0)'), null);
});

test('blocks a concurrent refresh and merges a repository across days', () => {
  const db = openDatabase();
  try {
    const now = new Date(stamp);
    assert.equal(claimRefresh(db, 'force', now, '2026-01-03'), 'started');
    assert.equal(claimRefresh(db, 'force', now, '2026-01-03'), 'running');
    const [post] = parseTrending(repoHtml, github, stamp);
    const status = { attempted: stamp, day: '2026-01-03', failed: [], engine: 'local' };
    persistRefresh(db, setting(db, 'lease').id, [post], status);
    assert.equal(claimRefresh(db, 'due', now, '2026-01-03'), 'started');
    persistRefresh(db, setting(db, 'lease').id, [], { ...status, edition: refreshEdition });
    assert.equal(claimRefresh(db, 'due', now, '2026-01-03'), 'skipped');
    const next = new Date(+now + 86400_000);
    assert.equal(claimRefresh(db, 'due', next, '2026-01-04'), 'started');
    persistRefresh(db, setting(db, 'lease').id, [{ ...post, rank: 2, seen: next.toISOString() }], {});
    assert.equal(db.prepare('SELECT count(*) AS total FROM posts').get().total, 1);
    assert.equal(db.prepare('SELECT rank FROM posts').get().rank, 2);
  } finally {
    db.close();
  }
});

test('translates source paragraphs while keeping the repository name intact', async () => {
  const post = { category: 'github', title: 'org/app', excerpt: 'First paragraph.\n\nSecond paragraph.' };
  const fake = async () => [{ translation_text: 'متن فارسی' }];
  const translation = JSON.parse(await translatePost(post, fake));
  assert.equal(translation.title, 'org/app');
  assert.equal(translation.body, 'متن فارسی\n\nمتن فارسی');
});

test('quality picks reuse the post for a repository that was trending', () => {
  const db = openDatabase();
  try {
    const now = new Date(stamp);
    assert.equal(claimRefresh(db, 'force', now, '2026-01-03'), 'started');
    const [post] = parseTrending(repoHtml.replaceAll('/org/app', '/detekt/detekt'), github, stamp);
    persistRefresh(db, setting(db, 'lease').id, [post], {});
    seedQuality(db, new Date(+now + 86_400_000).toISOString());
    seedQuality(db, new Date(+now + 172_800_000).toISOString());
    const picked = db.prepare(`SELECT rank, focus, added FROM posts JOIN quality_picks ON id=post_id WHERE id = ?`).get(post.id);
    assert.equal(picked.rank, 1);
    assert.match(picked.focus, /کاتلین/);
    assert.equal(picked.added, '2026-01-04T08:00:00.000Z');
    assert.equal(db.prepare('SELECT count(*) AS total FROM posts WHERE url = ?').get(post.url).total, 1);
  } finally { db.close(); }
});
