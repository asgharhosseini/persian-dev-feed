import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { load } from 'cheerio';

export const categories = { github: 'ترند گیت‌هاب', quality: 'کیفیت کد', mobile: 'توسعه موبایل', android: 'مفاهیم اندروید', ai: 'هوش مصنوعی', programming: 'برنامه‌نویسی' };

export function isAndroidPost(post) {
  return post.category === 'android' || (post.category === 'mobile' && post.source === 'Android Developers');
}

export function postId(key) {
  return createHash('sha256').update(key).digest('hex').slice(0, 20);
}
const mobileTerms = /\b(android|ios|swiftui|react native|flutter|jetpack|kotlin|mobile|xcode)\b/i;
const aiTerms = /\b(ai|llms?|machine learning|pytorch|gemini|openai|chatgpt|claude|ollama|inference)\b/i;
const devTerms = /\b(programming|developer|typescript|javascript|python|rust|linux|github|software|compiler|database|postgres|browser|open.source|webassembly|web dev)\b/i;
const editorialHosts = new Set(['developer.android.com', 'android-developers.googleblog.com', 'developer.apple.com', 'openai.com', 'huggingface.co', 'github.blog']);

export async function fetchText(url, type = 'text', headers = {}) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(17_000),
    headers: { 'User-Agent': 'PersianDevFeed/1.0', ...headers },
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`HTTP ${response.status}`);
  }
  const reader = response.body.getReader();
  const buffers = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 8_000_000) {
      await reader.cancel();
      throw new Error('Response is too large');
    }
    buffers.push(value);
  }
  const text = Buffer.concat(buffers).toString('utf8');
  return type === 'json' ? JSON.parse(text) : text;
}

export function plain(html = '') {
  const $ = load(html, {}, false);
  $('script,style,svg,noscript').remove();
  $('p,br,li,h1,h2,h3,div').before(' ');
  return $.root().text().replace(/\s+/gu, ' ').trim();
}

export function shorten(text, max) {
  if (text.length <= max) return text;
  const part = text.slice(0, max);
  const lastSpace = part.lastIndexOf(' ');
  return `${lastSpace > max * .7 ? part.slice(0, lastSpace) : part}…`;
}

export function canonicalUrl(value, base) {
  try {
    const url = new URL(value, base);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid$|gclid$|mc_cid$|mc_eid$)/i.test(key)) url.searchParams.delete(key);
    }
    url.searchParams.sort();
    url.pathname = url.pathname.replace(/\/+$/, '') || '/';
    return url.href;
  } catch {
    return null;
  }
}

function dateOr(value, fallback) {
  const date = new Date(value || NaN);
  return Number.isNaN(+date) ? fallback : date.toISOString();
}

function categoryFor(title, fallback) {
  if (fallback !== 'programming') return fallback;
  return mobileTerms.test(title) ? 'mobile' : aiTerms.test(title) ? 'ai' : 'programming';
}

function post(raw, source, stamp) {
  const url = canonicalUrl(raw.url, source.url);
  if (!url || !raw.title) return null;
  const category = raw.category || source.category;
  const key = category === 'github' ? url.toLowerCase() : url;
  return {
    id: postId(key),
    category, url, title: shorten(raw.title, 280), source: source.name,
    published: dateOr(raw.date, stamp), seen: stamp, rank: raw.rank ?? null,
    stars: raw.stars ?? null, starsToday: raw.starsToday ?? null,
    language: raw.language || null, points: raw.points ?? null,
    excerpt: shorten(raw.excerpt || '', isAndroidPost({ category, source: source.name }) ? 2800 : 750), persian: null,
    fingerprint: raw.title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(),
  };
}

function number(text) {
  const value = text.match(/\d[\d,]*/)?.[0];
  return value ? Number(value.replaceAll(',', '')) : null;
}

export function parseTrending(html, source, stamp) {
  const $ = load(html);
  const repos = $('article.Box-row').toArray().flatMap((element, index) => {
    const row = $(element);
    const path = row.find('h2 a').attr('href');
    if (!path || !/^\/[\w.-]+\/[\w.-]+$/.test(path)) return [];
    return [post({
      url: path, title: path.slice(1), rank: index + 1,
      excerpt: row.find('p').first().text().replace(/\s+/g, ' ').trim(),
      stars: number(row.find('a[href$="/stargazers"]').text()),
      starsToday: number(row.find('.float-sm-right').text()),
      language: row.find('[itemprop="programmingLanguage"]').text().trim(),
    }, source, stamp)];
  });
  if (!repos.length) throw new Error('No repository rows found in GitHub Trending');
  return repos.slice(0, source.limit);
}

export function parseFeed(xml, source, stamp) {
  const $ = load(xml, { xml: true });
  if (!$('rss,feed,RDF').length) throw new Error('Invalid RSS or Atom response');
  return $('item,entry').toArray().flatMap((element) => {
    const entry = $(element);
    const link = entry.children('link').filter((_, node) => !$(node).attr('rel') || $(node).attr('rel') === 'alternate').first();
    const body = entry.children('description,summary').first().text() || entry.children('content,content\\:encoded').first().text();
    const item = post({
      title: plain(entry.children('title').first().text()),
      url: link.attr('href') || link.text().trim(),
      excerpt: plain(body),
      category: categoryFor(entry.children('title').first().text(), source.category),
      date: entry.children('pubDate,published,updated,dc\\:date').first().text(),
    }, source, stamp);
    return item ? [item] : [];
  }).sort((a, b) => b.published.localeCompare(a.published)).slice(0, source.limit);
}

export function parseHn(data, source, stamp) {
  if (!Array.isArray(data.hits)) throw new Error('Unexpected Hacker News response');
  return data.hits.flatMap((story) => {
    const title = plain(story.title || '');
    const excerpt = plain(story.story_text || '');
    const category = categoryFor(title, source.category);
    if (category === 'programming' && !devTerms.test(title)) return [];
    const item = post({ title, excerpt, category, points: story.points, date: story.created_at,
      url: story.url || `https://news.ycombinator.com/item?id=${story.objectID}` }, source, stamp);
    return item ? [item] : [];
  }).sort((a, b) => (b.points ?? 0) - (a.points ?? 0)).slice(0, source.limit);
}

export async function getSources() {
  let raw;
  try {
    raw = await readFile('sources.local.json', 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    raw = await readFile('sources.json', 'utf8');
  }
  const sources = JSON.parse(raw.replace(/^\uFEFF/, ''));
  if (!Array.isArray(sources) || !sources.length) throw new Error('No sources configured');
  for (const source of sources) {
    if (!source.name || !['feed', 'github', 'hn'].includes(source.type) || !categories[source.category]
        || !canonicalUrl(source.url) || !Number.isInteger(source.limit) || source.limit < 1 || source.limit > 40) {
      throw new Error('Invalid source configuration');
    }
  }
  return sources;
}

export async function fetchSource(source, stamp) {
  if (source.type === 'github') return parseTrending(await fetchText(source.url), source, stamp);
  if (source.type === 'hn') return parseHn(await fetchText(source.url, 'json'), source, stamp);
  return parseFeed(await fetchText(source.url), source, stamp);
}

export async function expandRepository(post) {
  try {
    const $ = load(await fetchText(post.url));
    const description = post.excerpt.replace(/[.\s]+$/, '').toLowerCase();
    const content = $('article.markdown-body p').toArray().map((element) => plain($(element).html() || ''))
      .filter((paragraph) => paragraph.length >= 50 && !paragraph.toLowerCase().startsWith(description || '\0')
        && !/^(?:license|copyright|https?:|star history)/i.test(paragraph))
      .slice(0, 2);
    const excerpt = [post.excerpt, ...content].filter(Boolean).join('\n\n');
    if (excerpt) post.excerpt = shorten(excerpt, 850);
  } catch {
    // The short description from Trending remains available if the README cannot be read.
  }
  return post;
}

export async function expandNews(post) {
  const android = isAndroidPost(post);
  if (!editorialHosts.has(new URL(post.url).hostname) || post.excerpt.length >= (android ? 2200 : 500)) return post;
  try {
    const $ = load(await fetchText(post.url));
    const summary = post.excerpt.replace(/[.\s]+$/, '').toLowerCase();
    const lead = $('article p, .post-body p, main .prose p').toArray().map((element) => plain($(element).html() || ''))
      .filter((paragraph) => paragraph.length >= 55 && !paragraph.toLowerCase().startsWith(summary || '\0')
        && !/^(?:copyright|subscribe|sign up|log in|today's newsletter)/i.test(paragraph))
      .slice(0, android ? 7 : 3);
    const excerpts = [post.excerpt, ...new Set(lead)].filter(Boolean);
    if (excerpts.length) post.excerpt = shorten(excerpts.join('\n\n'), android ? 2800 : 1100);
  } catch {
    // Keep the summary from the feed if opening the original article fails.
  }
  return post;
}
