import { pathToFileURL } from 'node:url';
import { claimRefresh, openDatabase, persistRefresh, setSetting, setting } from './db.mjs';
import { expandNews, expandRepository, fetchSource, getSources, isAndroidPost } from './sources.mjs';
import { getTranslator, translatePost } from './translate.mjs';
import { androidExampleVersion, newsCoverageVersion, newsFingerprint, writeArticles } from './articles.mjs';
import { discoverQuality, seedQuality } from './quality.mjs';

export function dayKey(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short' }).format(date);
}

export async function refresh(mode = 'force') {
  const sources = await getSources();
  const db = openDatabase();
  const now = new Date();
  const day = dayKey(now);
  const stamp = now.toISOString();
  try {
    seedQuality(db, stamp);
    const result = claimRefresh(db, mode, now, day);
    if (result !== 'started') return { result };
    const leaseId = setting(db, 'lease').id;
    const previous = setting(db, 'status');
    const [fetched, qualityPick] = await Promise.all([
      Promise.allSettled(sources.map((source) => fetchSource(source, stamp))),
      (async () => {
        if (setting(db, 'quality-search-day') === day) return;
        try {
          const pick = await discoverQuality(db, now, day);
          setSetting(db, 'quality-search-day', day);
          return pick;
        } catch (error) {
          console.error(`Code quality repository search: ${error.message}`);
        }
      })(),
    ]);
    const failed = [];
    const unique = new Map();
    const titles = new Set();
    for (const [index, batch] of fetched.entries()) {
      if (batch.status === 'rejected') {
        failed.push(sources[index].name);
        console.error(`${sources[index].name}: ${batch.reason?.cause?.code || batch.reason.message}`);
        continue;
      }
      for (const post of batch.value) {
        const duplicate = unique.get(post.id);
        if (duplicate) {
          duplicate.points ??= post.points;
          continue;
        }
        if (post.fingerprint.length >= 24 && titles.has(post.fingerprint)) continue;
        titles.add(post.fingerprint);
        unique.set(post.id, post);
      }
    }
    if (qualityPick && !unique.has(qualityPick.id)) unique.set(qualityPick.id, qualityPick);

    const stored = db.prepare(`SELECT id, title, persian, excerpt, seen, news_content.document, news_content.checked
      FROM posts LEFT JOIN news_content ON posts.id=news_content.post_id WHERE id = ?`);
    const sameHeadline = db.prepare('SELECT id FROM posts WHERE fingerprint = ? AND category != ? AND published >= ?');
    const cutoff = new Date(+now - 14 * 86400_000).toISOString();
    const posts = [...unique.values()].filter((post) => post.category === 'github' || post.fingerprint.length < 24
      || stored.get(post.id) || !sameHeadline.get(post.fingerprint, 'github', cutoff));
    const pendingArchive = db.prepare(`SELECT posts.* FROM posts LEFT JOIN news_content ON posts.id=news_content.post_id
      WHERE posts.category != 'github' AND news_content.post_id IS NULL ORDER BY published DESC LIMIT 36`).all();
    posts.push(...pendingArchive.filter((post) => !unique.has(post.id)).slice(0, mode === 'force' ? 8 : 4));
    await Promise.all(posts.map(async (post) => {
      const cached = stored.get(post.id);
      if (post.category === 'github') {
        if (cached?.excerpt && +now - Date.parse(cached.seen) < 7 * 86400_000 && cached.excerpt.includes('\n\n')) {
          post.excerpt = cached.excerpt;
        } else await expandRepository(post);
      } else {
        const document = cached?.document && JSON.parse(cached.document);
        const unchanged = document && cached.title === post.title && cached.excerpt === post.excerpt;
        if (unchanged && +now - Date.parse(cached.checked) < 3 * 86400_000) {
          post.news = document;
          post.newsChecked = cached.checked;
        } else {
          const collected = await expandNews(post);
          post.news = unchanged && document.kind === 'article' && collected.kind !== 'article' ? document : collected;
          post.newsChecked = post.news === document ? cached.checked : stamp;
        }
      }
    }));
    let translation = 'disabled';
    const engine = process.env.FEED_TRANSLATE === 'off' ? 'off' : process.env.FEED_ARTICLE_ENGINE || 'local';
    const status = {
      day, attempted: stamp, failed, engine, sourceCount: sources.length, received: posts.length,
      lastSuccess: failed.length < sources.length ? stamp : previous?.lastSuccess || null,
    };
    if (process.env.FEED_TRANSLATE !== 'off' && posts.length) {
      persistRefresh(db, leaseId, posts, { ...status, translation: 'pending' }, false);
      const needsTranslation = [];
      try {
        for (const post of posts) {
          const cached = JSON.parse(stored.get(post.id)?.persian || 'null');
          const covered = !post.news || (cached?.newsCoverageVersion === newsCoverageVersion
            && cached.evidenceFingerprint === newsFingerprint(post.news));
          if (cached?.originalTitle === post.title && cached?.originalExcerpt === post.excerpt
              && (engine !== 'codex' || (cached.engine === 'codex' && covered && (!isAndroidPost(post) || cached.androidExampleVersion === androidExampleVersion)))) {
            post.persian = JSON.stringify(cached);
          } else if (engine === 'codex' || post.category !== 'github' || post.excerpt) {
            post.persian = null;
            needsTranslation.push(post);
          }
        }
        if (needsTranslation.length) {
          if (engine === 'codex') {
            const batches = [];
            const news = needsTranslation.filter((post) => post.news);
            const repositories = needsTranslation.filter((post) => !post.news);
            for (const [items, size] of [[news, 2], [repositories, 12]]) {
              for (let index = 0; index < items.length; index += size) batches.push(items.slice(index, index + size));
            }
            const deadline = Date.now() + 210_000;
            let next = 0;
            await Promise.all(Array.from({ length: Math.min(5, batches.length) }, async () => {
              while (next < batches.length && Date.now() < deadline) {
                const batch = batches[next++];
                try { await writeArticles(batch); }
                catch (error) { console.error(error.message); }
              }
            }));
          } else {
            const translate = await getTranslator();
            const until = Date.now() + 210_000;
            for (const post of needsTranslation) {
              if (Date.now() > until) break;
              post.persian = await translatePost(post, translate);
            }
          }
        }
        translation = needsTranslation.some((post) => !post.persian) ? 'partial' : 'ok';
      } catch (error) {
        translation = 'unavailable';
        console.error(`Persian translation: ${error.message}`);
      }
    }
    const finished = { ...status, finished: new Date().toISOString(), translation };
    persistRefresh(db, leaseId, posts, finished);
    return { result: failed.length === sources.length ? 'failed' : 'done', ...finished };
  } finally {
    db.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await refresh(process.argv.includes('--due') ? 'due' : 'force');
    console.log(JSON.stringify(result));
    if (result.result === 'failed') process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
