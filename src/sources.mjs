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
const editorialHosts = new Set(['developer.android.com', 'android-developers.googleblog.com', 'developer.apple.com', 'openai.com',
  'huggingface.co', 'github.blog', 'developer.mozilla.org', 'hacks.mozilla.org', 'web.dev', 'developer.chrome.com', 'blog.rust-lang.org',
  'blog.google', 'research.google', 'kotlinlang.org', 'blog.jetbrains.com', 'swift.org', 'www.swift.org', 'reactnative.dev', 'blog.flutter.dev',
  'engineering.fb.com', 'go.dev', 'www.anthropic.com', 'aws.amazon.com', 'www.infoq.com']);
export const newsDocumentRevision = 2;
const feedBody = Symbol('feedBody');

export async function fetchText(url, type = 'text', headers = {}, allowedHosts) {
  const options = {
    signal: AbortSignal.timeout(17_000),
    headers: { 'User-Agent': 'PersianDevFeed/1.0', ...headers },
  };
  let response;
  if (allowedHosts) {
    let target = new URL(url);
    for (let count = 0; count <= 4; count++) {
      if (target.protocol !== 'https:' || target.username || target.password || target.port || !allowedHosts.has(target.hostname)) {
        throw new Error('Article redirected outside the supported publishers');
      }
      response = await fetch(target, { ...options, redirect: 'manual' });
      if (response.status < 300 || response.status >= 400) break;
      const location = response.headers.get('location');
      await response.body?.cancel();
      if (!location || count === 4) throw new Error('Invalid article redirect');
      target = new URL(location, target);
    }
  } else response = await fetch(url, options);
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
  if (type === 'json') return JSON.parse(text);
  if (type === 'article') return { text, url: response.url };
  return text;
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
    const body = entry.children('content,content\\:encoded').first().text();
    const excerpt = entry.children('description,summary').first().text() || body;
    const item = post({
      title: plain(entry.children('title').first().text()),
      url: link.attr('href') || link.text().trim(),
      excerpt: plain(excerpt),
      category: categoryFor(entry.children('title').first().text(), source.category),
      date: entry.children('pubDate,published,updated,dc\\:date').first().text(),
    }, source, stamp);
    if (!item) return [];
    if (body) item[feedBody] = body;
    return [item];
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

function articleBlocks($, root) {
  root.find('script,style,noscript,svg,nav,footer,form,button,.devsite-toc,.share,.related-posts,.newsletter,.adb--subscribe').remove();
  const seen = new Set();
  return root.find('h2,h3,h4,p,li,blockquote,pre,table,figcaption').toArray().flatMap((node) => {
    if ($(node).parents('p,li,blockquote,pre,table').length) return [];
    const tag = node.tagName;
    const heading = /^h[234]$/.test(tag);
    let value;
    if (tag === 'pre') value = $(node).text().trim();
    else if (tag === 'table') value = $(node).find('tr').toArray().map((row) => $(row).children('th,td').toArray().map((cell) => $(cell).text().trim()).join(' | ')).join('\n');
    else value = plain($(node).html() || '');
    const key = value?.toLocaleLowerCase('en');
    if (!key || seen.has(key) || /^(subscribe to|sign up for our|share this (post|article)|back to top|table of contents)\b/i.test(value)) return [];
    seen.add(key);
    return [{ type: heading ? 'heading' : tag === 'li' ? 'list' : tag === 'pre' ? 'code' : tag === 'table' ? 'table'
      : tag === 'blockquote' ? 'quote' : 'text', text: value }];
  });
}

export function extractNewsArticle(html, articleUrl) {
  const $ = load(html);
  const url = new URL(articleUrl);
  const author = $('meta[name="author"]').attr('content') || $('[rel~="author"]').first().text().trim();
  const androidBlog = url.hostname === 'developer.android.com' && url.pathname.startsWith('/blog/posts/');
  const roots = ['.devsite-article-body', '[itemprop="articleBody"]', '.entry-content', '.post-content', '.blog-content',
    '.prose', 'article', 'main'];
  const candidates = roots.flatMap((selector) => $(selector).toArray().map((node) => {
    const blocks = articleBlocks($, $(node).clone());
    const size = blocks.reduce((total, block) => total + (['text', 'list'].includes(block.type) ? block.text.length : 0), 0);
    return { blocks, size, node };
  }));
  const largest = candidates.reduce((max, candidate) => Math.max(max, candidate.size), 0);
  const selected = candidates.find(({ size }) => size >= 200 && size >= largest * .85);
  if (!selected) return null;
  // An unrelated license in a global menu or a recommended post cannot authorize this article.
  const articleLinks = $(selected.node).find('a[rel~="license"], link[rel~="license"]')
    .filter((_, node) => !$(node).parents('nav,footer,.related-posts').length);
  const licenseLinks = $('head link[rel~="license"]').add(articleLinks);
  const declared = licenseLinks.toArray().map((node) => $(node).attr('href')).filter(Boolean);
  const notice = $(selected.node).find('[class*="license"], [id*="license"], [class*="copyright"]').text();
  const restricted = /all rights reserved|all content ©|used (under|with) permission|no[ -]derivatives|CC BY-ND/i.test(notice);
  const reuse = /^https:\/\/creativecommons\.org\/(?:licenses\/by(?:-sa)?\/(?:2\.0|2\.5|3\.0|4\.0)|publicdomain\/zero\/1\.0)\/?$/i;
  const license = restricted ? null : declared.length
    ? (declared.every((href) => reuse.test(href)) ? declared[0] : null)
    : (androidBlog ? 'https://creativecommons.org/licenses/by/2.5/' : null);
  return { kind: 'article', revision: newsDocumentRevision, publisherUrl: url.href,
    blocks: selected.blocks, author: shorten(author || '', 240), license };
}

export async function expandNews(post) {
  const url = new URL(post.url);
  if (editorialHosts.has(url.hostname)) {
    try {
      const { text, url: publisherUrl } = await fetchText(url, 'article', {}, editorialHosts);
      const article = extractNewsArticle(text, publisherUrl);
      if (article) return article;
    } catch {
      // Fall back to the material provided by the feed.
    }
  }
  const body = post[feedBody];
  if (body) {
    const $ = load(body);
    const blocks = articleBlocks($, $('body'));
    if (blocks.filter((block) => block.type === 'text').length >= 2) return { kind: 'feed', revision: newsDocumentRevision, blocks, license: null };
  }
  return { kind: 'excerpt', revision: newsDocumentRevision, blocks: post.excerpt ? [{ type: 'text', text: post.excerpt }] : [], license: null };
}

export function newsExcerpt(text) {
  const words = text.trim().split(/\s+/u);
  return words.length > 25 ? `${words.slice(0, 25).join(' ')}…` : text;
}

export function newsEvidence(document, budget = 52_000) {
  if (!document) return '';
  const blocks = document.blocks.map(({ type, text }) => type === 'heading' ? `## ${text}` : type === 'list' ? `- ${text}` : text);
  if (blocks.join('\n\n').length <= budget) return blocks.join('\n\n');
  // Sample every interval of a long article so the conclusion and later sections reach the writer.
  const interval = Math.max(1000, Math.floor(budget / 12));
  const text = blocks.join('\n\n');
  const chunks = [];
  for (let index = 0; index < 12; index++) {
    const from = Math.round(index * (text.length - interval) / 11);
    chunks.push(text.slice(from, from + interval).replace(index === 0 ? /$^/ : /^\S*\s/u, ''));
  }
  return chunks.join('\n\n[… استمرار مقاله …]\n\n');
}
