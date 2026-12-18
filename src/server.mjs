import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { openDatabase, setting } from './db.mjs';
import { categories } from './sources.mjs';
import { seedQuality } from './quality.mjs';
import { renderAndroidLesson, renderFeed, renderMissing, renderPost } from './views.mjs';
import { getAndroidLesson } from './android-lessons.mjs';

const port = Number(process.env.FEED_PORT || 4178);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('FEED_PORT must be an integer from 1 to 65535');
const host = '127.0.0.1';
const db = openDatabase();
seedQuality(db);
const localHosts = new Set([`${host}:${port}`, `localhost:${port}`]);
const typeFont = 'font/woff2';
const fonts = '../node_modules/@fontsource-variable/vazirmatn/files/';
const assets = new Map([
  ['/style.css', ['../public/style.css', 'text/css; charset=utf-8']],
  ['/app.js', ['../public/app.js', 'text/javascript; charset=utf-8']],
  ['/favicon.svg', ['../public/favicon.svg', 'image/svg+xml']],
  ['/font-arabic.woff2', [`${fonts}vazirmatn-arabic-wght-normal.woff2`, typeFont]],
  ['/font-latin.woff2', [`${fonts}vazirmatn-latin-wght-normal.woff2`, typeFont]],
]);
const joinedPosts = `SELECT posts.*, quality_picks.added AS qualityDate, quality_picks.focus AS qualityFocus,
  quality_picks.overview AS qualityOverview, quality_picks.usage AS qualityUsage,
  CASE WHEN category = 'github' THEN seen ELSE published END AS display_date
  FROM posts LEFT JOIN quality_picks ON quality_picks.post_id = posts.id`;
const prepared = {
  all: db.prepare(`${joinedPosts}
    WHERE CASE @category
      WHEN 'quality' THEN quality_picks.post_id IS NOT NULL
      WHEN 'github' THEN category = 'github' AND rank IS NOT NULL
      WHEN 'android' THEN category = 'android' OR (category = 'mobile' AND source = 'Android Developers')
      WHEN 'mobile' THEN category IN ('mobile', 'android')
      WHEN 'all' THEN @archive OR category != 'github' OR rank IS NOT NULL
      ELSE category = @category END
    ORDER BY CASE WHEN @category = 'quality' THEN qualityDate END DESC,
      substr(display_date, 1, 10) DESC, category = 'github', display_date DESC, rank, id LIMIT @limit OFFSET @offset`),
  trends: db.prepare(`SELECT * FROM posts WHERE category='github' AND rank IS NOT NULL AND seen =
    (SELECT max(seen) FROM posts WHERE category='github' AND rank IS NOT NULL) ORDER BY rank LIMIT 3`),
  quality: db.prepare(`${joinedPosts} WHERE quality_picks.post_id IS NOT NULL ORDER BY qualityDate DESC, quality_picks.rowid LIMIT 3`),
  post: db.prepare(`SELECT details.*, news_content.document AS news,
    news_translations.source_hash AS newsTranslationHash, news_translations.result AS newsTranslation
    FROM (${joinedPosts}) details LEFT JOIN news_content ON news_content.post_id=details.id
    LEFT JOIN news_translations ON news_translations.post_id=details.id WHERE details.id = ?`),
};
const pageSize = 12;
let child;
let refreshError = false;

function doRefresh(mode) {
  if (child) return;
  refreshError = false;
  const worker = fileURLToPath(new URL('./refresh.mjs', import.meta.url));
  const startStamp = new Date(Date.now() - 1000).toISOString();
  child = spawn(process.execPath, [worker, ...(mode === 'due' ? ['--due'] : [])], { stdio: 'inherit', windowsHide: true });
  child.on('error', (error) => {
    console.error(error.message);
    refreshError = true;
  });
  child.on('close', (code) => {
    const status = setting(db, 'status');
    if (code !== 0 && (!status || !status.failed.length || status.attempted < startStamp)) refreshError = true;
    child = undefined;
  });
}

function state() {
  const lease = setting(db, 'lease');
  const status = setting(db, 'status');
  return { status, running: Boolean(child || (lease && lease.expires > new Date().toISOString())), error: refreshError };
}

function reply(response, code, body, type = 'text/plain; charset=utf-8', cache = 'no-store') {
  response.writeHead(code, {
    'Content-Type': type,
    'Cache-Control': cache,
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  response.end(body);
}

const html = 'text/html; charset=utf-8';
const json = 'application/json; charset=utf-8';

const server = createServer(async (request, response) => {
  try {
    if (!localHosts.has(request.headers.host)) return reply(response, 403, 'Local access only');
    const url = new URL(request.url, `http://${host}:${port}`);
    if (request.method === 'POST' && url.pathname === '/refresh') {
      const origin = request.headers.origin;
      if (request.headers['x-feed-refresh'] !== '1' || (origin && origin !== `http://${request.headers.host}`)) {
        return reply(response, 403, 'Invalid refresh request');
      }
      if (!state().running) doRefresh('force');
      return reply(response, 202, JSON.stringify(state()), json);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return reply(response, 405, 'Method not allowed');
    if (url.pathname === '/health') return reply(response, 200, 'PersianDevFeed\n');
    const asset = assets.get(url.pathname);
    if (asset) {
      const [path, type] = asset;
      return reply(response, 200, await readFile(new URL(path, import.meta.url)), type, 'public, max-age=3600');
    }
    const current = state();
    if (url.pathname === '/status') return reply(response, 200, JSON.stringify(current), json);
    const status = current.error ? { ...current.status, error: true } : current.status;
    if (url.pathname === '/' || url.pathname === '/archive') {
      const selected = url.searchParams.get('category');
      const category = Object.hasOwn(categories, selected) ? selected : 'all';
      const page = Math.min(1_000_000, Math.max(1, Number.parseInt(url.searchParams.get('page'), 10) || 1));
      const archive = url.pathname === '/archive';
      const posts = prepared.all.all({ category, archive: Number(archive), limit: pageSize + 1, offset: (page - 1) * pageSize });
      const home = !archive && page === 1 && category === 'all';
      const trends = home ? prepared.trends.all() : [];
      const quality = home ? prepared.quality.all() : [];
      return reply(response, 200, renderFeed({ posts: posts.slice(0, pageSize), category, page, archive, trends, quality, status,
        running: current.running, more: posts.length > pageSize }), html);
    }
    const lessonSlug = url.pathname.match(/^\/android\/([a-z0-9-]+)$/)?.[1];
    const lesson = lessonSlug && getAndroidLesson(lessonSlug);
    if (lesson) return reply(response, 200, renderAndroidLesson(lesson, status, current.running), html);
    const match = url.pathname.match(/^\/post\/([a-f0-9]{20})$/);
    const post = match && prepared.post.get(match[1]);
    if (post) return reply(response, 200, renderPost(post, status, current.running), html);
    return reply(response, 404, renderMissing(status, current.running), html);
  } catch (error) {
    console.error(error.message);
    return reply(response, 500, 'خبرخوان با خطا روبه‌رو شد.');
  }
});

server.listen(port, host, () => {
  console.log(`PersianDevFeed: http://${host}:${port}`);
  if (process.env.FEED_CATCHUP !== 'off') doRefresh('due');
});

const taskParent = Number(process.env.FEED_TASK_PARENT_PID);
if (Number.isInteger(taskParent) && taskParent > 0) {
  setInterval(() => {
    try { process.kill(taskParent, 0); }
    catch (error) { if (error.code === 'ESRCH') process.exit(0); }
  }, 2000).unref();
}
