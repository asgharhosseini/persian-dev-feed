import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from 'cheerio';
import { expandNews, extractNewsArticle, newsEvidence, parseFeed } from '../src/sources.mjs';
import { newsTranslationHash, planNewsTranslation, validateNewsTranslation } from '../src/full-news.mjs';
import { renderPost } from '../src/views.mjs';

const stamp = '2026-12-18T06:00:00.000Z';
const source = { name: 'Android Developers', url: 'https://developer.android.com/static/blog/atom.xml', category: 'android', limit: 1 };
const long = 'This paragraph supplies verifiable details about platform behavior and explains compatibility for teams maintaining existing mobile applications. '.repeat(2);
const url = 'https://developer.android.com/blog/posts/example-article';

test('article extraction keeps the title structure, tables, list content and conclusion', () => {
  const article = extractNewsArticle(`<main><article><h2>Beginning</h2><div class="prose"><p>${long}</p></div><ul><li>Optional feature</li></ul>
    <h2>Compatibility</h2><table><tr><th>Version</th><td>38</td></tr></table><aside><p>Important note</p></aside>
    <h2>Conclusion</h2><p>Final release guidance. ${long}</p><footer><p>Subscribe to our newsletter</p></footer>
    <div class="adb--subscribe"><p>Get weekly developer updates in your inbox.</p></div></article></main>`, url);
  assert.deepEqual(article.blocks.filter((block) => block.type === 'heading').map((block) => block.text), ['Beginning', 'Compatibility', 'Conclusion']);
  assert.match(newsEvidence(article), /Version \| 38/);
  assert.match(newsEvidence(article), /Final release guidance/);
  assert.match(newsEvidence(article), /Important note/);
  assert.doesNotMatch(newsEvidence(article), /newsletter|your inbox/i);
  assert.equal(article.license, 'https://creativecommons.org/licenses/by/2.5/');
});

test('a long article sends evidence from the end as well as the beginning', () => {
  const article = { blocks: [{ type: 'heading', text: 'Start heading' }, { type: 'text', text: long.repeat(400) },
    { type: 'heading', text: 'Last heading' }, { type: 'text', text: 'The final conclusion covers migration' }] };
  const evidence = newsEvidence(article);
  assert.ok(evidence.length < 53_000);
  assert.match(evidence, /Start heading/);
  assert.match(evidence, /The final conclusion covers migration/);
});

test('an available embedded full feed body supplies sections when article retrieval is unsupported', async () => {
  const primary = { ...source, url: 'https://example.com/feed', name: 'Example', category: 'programming' };
  const atom = `<feed><entry><link href="https://example.com/post"/><title>Programming</title><published>${stamp}</published>
    <summary>Short headline</summary><content type="html"><![CDATA[<h2>Details</h2><p>${long}</p><p>End of source.</p>]]></content></entry></feed>`;
  const [post] = parseFeed(atom, primary, stamp);
  assert.equal(post.excerpt, 'Short headline');
  const result = await expandNews(post);
  assert.equal(result.kind, 'feed');
  assert.match(newsEvidence(result), /End of source/);
  assert.equal(result.license, null);
});

test('a news page shows a licensed translation inline only when the current source was completely translated', () => {
  const [post] = parseFeed(`<feed><entry><link href="${url}"/><title>News</title><summary>Short overview</summary></entry></feed>`, source, stamp);
  const article = extractNewsArticle(`<article><h2>Conclusion</h2><p>${long}</p><p>Original conclusion &lt;unsafe&gt;</p></article>`, url);
  post.persian = JSON.stringify({ title: 'خبر آزمون', body: 'خلاصه', sections: [{ heading: 'محدودیت‌ها', paragraphs: ['شرایط استفاده بررسی شد.'] }],
    originalTitle: post.title, originalExcerpt: post.excerpt });
  post.news = JSON.stringify({ ...article, license: null });
  post.newsTranslationHash = newsTranslationHash(article);
  const translated = planNewsTranslation(article).map(batch => validateNewsTranslation(batch, { withheld: false,
    blocks: batch.map(({ id }) => ({ id, text: 'پایان گزارش فارسی <unsafe>' })) }));
  post.newsTranslation = JSON.stringify({ state: 'complete', chunks: translated });
  let $ = load(renderPost(post, null, false));
  assert.match($('.news-sections').text(), /محدودیت‌ها/);
  assert.equal($('.news-origin').attr('href'), url);
  assert.equal($('.translated-news').length, 0);
  post.news = JSON.stringify(article);
  $ = load(renderPost(post, null, false));
  assert.match($('.translated-news').text(), /پایان گزارش فارسی <unsafe>/);
  assert.equal($('.article-header .news-origin').length, 0);
  assert.equal($('.news-source a').length, 2);
  assert.equal($('unsafe').length, 0);
  post.newsTranslation = JSON.stringify({ state: 'pending', chunks: translated });
  assert.equal(load(renderPost(post, null, false))('.translated-news').length, 0);
});

test('translation requires every block and rejects a conflicting article license', () => {
  const html = `<article><h2>Intro</h2><p>${long}</p><a rel="license" href="https://creativecommons.org/licenses/by-nd/4.0/">License</a></article>`;
  assert.equal(newsTranslationHash(extractNewsArticle(html, url)), null);
  const accepted = extractNewsArticle(html.replace('by-nd', 'by'), url);
  const [batch] = planNewsTranslation(accepted);
  assert.throws(() => validateNewsTranslation(batch, { withheld: false, blocks: [{ id: 0, text: 'مقدمه' }] }));
  assert.equal(validateNewsTranslation(batch, { withheld: true, blocks: [] }), null);
});

test('a global footer license does not apply to third-party articles', () => {
  const html = `<main><article><p>${long}</p></article><footer><a rel="license" href="https://creativecommons.org/licenses/by/4.0/">Website license</a></footer></main>`;
  const result = extractNewsArticle(html, 'https://openai.com/news/example');
  assert.equal(result.license, null);
});
