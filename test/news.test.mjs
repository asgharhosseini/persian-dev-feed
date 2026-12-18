import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from 'cheerio';
import { expandNews, extractNewsArticle, newsEvidence, parseFeed } from '../src/sources.mjs';
import { renderPost } from '../src/views.mjs';

const stamp = '2026-12-18T06:00:00.000Z';
const source = { name: 'Android Developers', url: 'https://developer.android.com/static/blog/atom.xml', category: 'android', limit: 1 };
const long = 'This paragraph supplies verifiable details about platform behavior and explains compatibility for teams maintaining existing mobile applications. '.repeat(2);
const url = 'https://developer.android.com/blog/posts/example-article';

test('article extraction keeps the title structure, tables, list content and conclusion', () => {
  const article = extractNewsArticle(`<main><article><h2>Beginning</h2><div class="prose"><p>${long}</p></div><ul><li>Optional feature</li></ul>
    <h2>Compatibility</h2><table><tr><th>Version</th><td>38</td></tr></table><aside><p>Important note</p></aside>
    <h2>Conclusion</h2><p>Final release guidance. ${long}</p><footer><p>Subscribe to our newsletter</p></footer></article></main>`, url);
  assert.deepEqual(article.blocks.filter((block) => block.type === 'heading').map((block) => block.text), ['Beginning', 'Compatibility', 'Conclusion']);
  assert.match(newsEvidence(article), /Version \| 38/);
  assert.match(newsEvidence(article), /Final release guidance/);
  assert.match(newsEvidence(article), /Important note/);
  assert.doesNotMatch(newsEvidence(article), /newsletter/i);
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

test('a news page renders the reported sections and only offers original text with a license', () => {
  const [post] = parseFeed(`<feed><entry><link href="${url}"/><title>News</title><summary>Short overview</summary></entry></feed>`, source, stamp);
  const blocks = [{ type: 'heading', text: 'Conclusion' }, { type: 'text', text: 'Original conclusion <unsafe>' }];
  post.persian = JSON.stringify({ title: 'خبر آزمون', body: 'خلاصه', sections: [{ heading: 'محدودیت‌ها', paragraphs: ['شرایط استفاده بررسی شد.'] }],
    originalTitle: post.title, originalExcerpt: post.excerpt });
  post.news = JSON.stringify({ kind: 'article', blocks, author: 'Android Developers', license: null });
  let $ = load(renderPost(post, null, false));
  assert.match($('.news-sections').text(), /محدودیت‌ها/);
  assert.equal($('.news-origin').attr('href'), url);
  assert.equal($('.original-news').length, 0);
  post.news = JSON.stringify({ kind: 'article', blocks, author: 'Android Developers', license: 'https://creativecommons.org/licenses/by/2.5/' });
  $ = load(renderPost(post, null, false));
  assert.match($('.original-news').text(), /Original conclusion <unsafe>/);
  assert.equal($('unsafe').length, 0);
});
