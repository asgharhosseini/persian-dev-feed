import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from 'cheerio';
import { androidLessons, getAndroidLesson } from '../src/android-lessons.mjs';
import { androidLabs } from '../src/android-labs.mjs';
import { isAndroidPost, parseFeed } from '../src/sources.mjs';
import { renderAndroidLesson, renderFeed, renderPost } from '../src/views.mjs';

const stamp = '2026-12-18T06:00:00.000Z';
const atom = `<feed><entry><title>Biometric Compose</title><link href="https://developer.android.com/blog/posts/example?utm_source=atom"/>
  <published>${stamp}</published><summary>Authentication launcher for a Compose app.</summary></entry></feed>`;

test('Android Atom entries use the concepts feed without changing existing article IDs', () => {
  const source = { name: 'Android Developers', url: 'https://developer.android.com/static/blog/atom.xml', limit: 8 };
  const [android] = parseFeed(atom, { ...source, category: 'android' }, stamp);
  const [existing] = parseFeed(atom, { ...source, category: 'mobile' }, stamp);
  assert.equal(android.id, existing.id);
  assert.equal(android.category, 'android');
  assert.ok(isAndroidPost(existing));
});

test('the Android catalog is available without articles and lessons render literal code and sources', () => {
  const $feed = load(renderFeed({ posts: [], status: null, running: false, category: 'android', archive: false, page: 1, trends: [] }));
  assert.equal($feed('[aria-labelledby="android-lessons"] .card').length, androidLessons.length);
  for (const lesson of androidLessons) {
    const $ = load(renderAndroidLesson(getAndroidLesson(lesson.slug), null, false));
    assert.deepEqual($('pre code').toArray().map((code) => $(code).text()), [lesson.code, androidLabs[lesson.slug].code]);
    assert.equal($('[data-copy-code]').length, 2);
    assert.equal($('.lesson-outline a[href="#project"]').length, 1);
    assert.equal($('.lesson-walkthrough section').length, 3);
    assert.equal(androidLabs[lesson.slug].checks.length, 3);
    assert.ok(lesson.steps.length > 1);
    assert.match($('article').text(), /نتیجهٔ مورد انتظار/);
    assert.ok($('.lesson-sources a').toArray().every((link) => new URL($(link).attr('href')).hostname === 'developer.android.com'));
  }
});

test('an Android news article renders its practical example and links to the matching lesson', () => {
  const source = { name: 'Android Developers', url: 'https://developer.android.com/static/blog/atom.xml', limit: 8, category: 'android' };
  const [post] = parseFeed(atom, source, stamp);
  post.persian = JSON.stringify({ title: 'قفل صفحه', body: 'لانچر به Compose اضافه شد.', context: 'برای صفحه یادداشت خصوصی.',
    example: 'باز شدن یادداشت را پس از تأیید بررسی کنید.', originalTitle: post.title, originalExcerpt: post.excerpt });
  const $ = load(renderPost(post, null, false));
  assert.match($('.article-body').text(), /مثال عملی در پروژه/);
  assert.match($('.article-body').text(), /باز شدن یادداشت را پس از تأیید/);
  assert.equal($('.lesson-reference').attr('href'), '/android/biometric-compose');
});
