import { categories, isAndroidPost, newsExcerpt, shorten } from './sources.mjs';
import { androidLessons, relatedAndroidLesson } from './android-lessons.mjs';
import { androidLabs } from './android-labs.mjs';
import { fullNewsBlocks } from './full-news.mjs';
import packageInfo from '../package.json' with { type: 'json' };

const icons = {
  pulse: '<path d="M2 12h5l3-7 4 14 3-7h5"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2 6m2-11v5h-5"/>',
  github: '<path d="M8 6 2 12l6 6m8-12 6 6-6 6m-2-15-4 18"/>',
  quality: '<path d="M12 22S4 18 4 11V5l8-3 8 3v6c0 7-8 11-8 11Z"/><path d="m8.5 11.5 2.5 2.5 4.5-5"/>',
  mobile: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18h2"/>',
  android: '<path d="M3 16h18v2H3zm2 0a7 7 0 0 1 14 0M6 4l2 4m10-4-2 4M9 12h.1m5.9 0h.1"/>',
  ai: '<path d="M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10Z"/>',
  programming: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/>',
  all: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  archive: '<path d="M4 8h16v12H4zM3 4h18v4H3zm6 8h6"/>',
  left: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  link: '<path d="M7 17 17 7m-9 0h9v9"/>',
  star: '<path d="m12 3 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};

function icon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}

const date = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'long' });
const longDate = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'full' });
const time = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit' });
const digits = new Intl.NumberFormat('fa-IR');
const shortNumber = new Intl.NumberFormat('fa-IR', { notation: 'compact', maximumFractionDigits: 1 });
const postDate = (post) => date.format(new Date(post.category === 'github' ? post.seen : post.published));

export function escape(text) {
  return String(text ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function description(post) {
  const translation = JSON.parse(post.persian || 'null');
  if (translation?.originalTitle !== post.title || translation?.originalExcerpt !== post.excerpt) return { title: post.title, body: '', localized: false };
  return { ...translation, localized: true };
}

function topic(post, qualityView = false) {
  const category = qualityView || (post.qualityFocus && post.rank === null) ? 'quality' : isAndroidPost(post) ? 'android' : post.category;
  return `<span class="topic" data-topic="${category}">${icon(category, 15)}${categories[category]}</span>`;
}

const feedLink = (category = 'all', archive = false, page = 1) => {
  const params = new URLSearchParams();
  if (category !== 'all') params.set('category', category);
  if (page !== 1) params.set('page', page);
  return `${archive ? '/archive' : '/'}${params.size ? `?${params}` : ''}`;
};

function nav(category, archive) {
  return `<nav class="filters" aria-label="دسته‌بندی مطالب">${Object.entries({ all: 'همه مطالب', ...categories }).map(([key, title]) => {
    const active = category === key;
    return `<a class="filter${active ? ' active' : ''}" href="${escape(feedLink(key, archive))}"${active ? ' aria-current="page"' : ''}>${icon(key, 17)}${title}</a>`;
  }).join('')}</nav>`;
}

function updateMessage(status, running) {
  if (running) return 'در حال دریافت و آماده‌سازی مطالب…';
  if (status?.error) return 'به‌روزرسانی با خطا روبه‌رو شد. دوباره تلاش کنید.';
  if (status?.failed.length === status?.sourceCount && status) return 'دریافت ناموفق بود. اتصال به اینترنت را بررسی کنید.';
  if (status?.failed.length) return 'به‌روزرسانی انجام شد. بعضی منابع در دسترس نبودند.';
  if (['unavailable', 'partial'].includes(status?.translation)) return 'متن فارسی بعضی مطالب آماده نشد. برای تلاش دوباره، به‌روزرسانی کنید.';
  return '';
}

function header(status, running) {
  const updated = status?.lastSuccess && new Date(status.lastSuccess);
  return `<header class="top"><div class="wrap top-inner">
    <a class="brand" href="/" aria-label="نبض، صفحه اصلی"><span class="mark">${icon('pulse', 24)}</span><strong>نبض<span>.</span></strong></a>
    <div class="top-actions"><a class="archive-link" href="/archive">${icon('archive', 17)} آرشیو</a>
    <button class="refresh" type="button" data-refresh${running ? ' disabled aria-busy="true"' : ''}>${icon('refresh', 18)} <span>به‌روزرسانی</span></button></div>
  </div></header>
  <div class="wrap mast-status"><div class="last-update"><span class="status-dot${updated ? ' ready' : ''}"></span>${updated ? `آخرین دریافت ${date.format(updated)}، ${time.format(updated)}` : 'در انتظار نخستین دریافت'}</div><p data-notice role="status">${updateMessage(status, running)}</p></div>`;
}

function layout(title, body, status, running) {
  return `<!doctype html><html lang="fa" dir="rtl"><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escape(title)} | نبض</title><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/style.css?v=${packageInfo.version}"><script src="/app.js?v=${packageInfo.version}" defer></script>
  </head><body data-running="${running}"><a class="skip" href="#main">رفتن به محتوا</a>${header(status, running)}${body}
  <footer class="wrap footer"><a class="brand" href="/"><span class="mark">${icon('pulse', 19)}</span><strong>نبض<span>.</span></strong></a><span>خبرخوان برنامه‌نویسی</span></footer></body></html>`;
}

function postStats(post) {
  if (post.category !== 'github') return post.points === null ? '' : `<span>${digits.format(post.points)} رأی در Hacker News</span>`;
  return `${post.language ? `<span dir="ltr">${escape(post.language)}</span>` : ''}${post.stars !== null ? `<span class="star">${icon('star', 15)} ${shortNumber.format(post.stars)}</span>` : ''}`;
}

function card(post, lead = false, qualityView = false) {
  const details = description(post);
  const excerpt = post.category === 'github' ? post.excerpt : newsExcerpt(post.excerpt);
  const summary = shorten(((qualityView ? post.qualityOverview : '') || details.intro || details.body || post.qualityOverview || post.qualityFocus || excerpt).replace(/\s+/gu, ' '), lead ? 300 : 180);
  const dateValue = qualityView ? post.qualityDate : post.category === 'github' ? post.seen : post.published;
  return `<article class="card${lead ? ' lead' : ''}"><div class="card-meta">${topic(post, qualityView)}<time datetime="${dateValue}">${date.format(new Date(dateValue))}</time></div>
    <${lead ? 'h2' : 'h3'} dir="auto"><a href="/post/${post.id}">${escape(details.title)}</a></${lead ? 'h2' : 'h3'}>
    ${summary ? `<p class="summary" dir="auto">${escape(summary)}</p>` : ''}
    <div class="card-footer"><div>${qualityView ? `<span>${escape(post.qualityFocus)}</span>` : `<bdi>${escape(post.source)}</bdi>`}${postStats(post)}</div><a class="card-arrow" href="/post/${post.id}" tabindex="-1" aria-hidden="true">${icon('left', 21)}</a></div></article>`;
}

function trendRail(posts) {
  if (!posts.length) return '';
  return `<aside class="rail" aria-labelledby="rail-title"><div class="rail-heading"><div class="rail-icon">${icon('github', 21)}</div><div><h2 id="rail-title">ترند گیت‌هاب</h2><p>${postDate(posts[0])}</p></div></div><ol>${posts.map((post) => `<li><span class="rank">${digits.format(post.rank)}</span><div><a href="/post/${post.id}" dir="ltr">${escape(post.title)}</a><div class="rail-meta">${post.language ? `<span dir="ltr">${escape(post.language)}</span>` : ''}${post.starsToday !== null ? `<span class="rail-stars">${icon('star', 13)} ${shortNumber.format(post.starsToday)} امروز</span>` : ''}</div></div></li>`).join('')}</ol><a class="rail-link" href="/?category=github">همه ترندها ${icon('left', 18)}</a></aside>`;
}

function empty(running, category, archive, page) {
  return `<section class="empty">${icon(running ? 'refresh' : 'archive', 28)}<h2>${running ? 'مطالب در حال آماده‌سازی هستند' : 'مطلبی برای نمایش نیست'}</h2><p>${running ? 'پس از پایان دریافت، فهرست به‌روز می‌شود.' : 'پس از دریافت از منابع، مطالب اینجا نمایش داده می‌شوند.'}</p>${page > 1 || category !== 'all' ? `<a href="${feedLink('all', archive)}">دیدن همه مطالب</a>` : ''}</section>`;
}

function androidShelf(compact) {
  const lessons = compact ? androidLessons.slice(0, 3) : androidLessons;
  return `<section class="feed-list" aria-labelledby="android-lessons"><div class="section-title">
    <h2 id="android-lessons">مفاهیم اندروید با مثال</h2>${compact ? `<a href="${feedLink('android')}">همه مفاهیم اندروید ${icon('left', 17)}</a>` : ''}</div>
    <div class="cards">${lessons.map((lesson) => `<article class="card">
      <div class="card-meta"><span class="topic" data-topic="android">${icon('android', 15)}${escape(lesson.label)}</span></div>
      <h3><a href="/android/${lesson.slug}">${escape(lesson.title)}</a></h3>
      <p class="summary">${escape(lesson.intro)}</p>
      <div class="card-footer"><span>${escape(lesson.language)}</span><a class="card-arrow" href="/android/${lesson.slug}" tabindex="-1" aria-hidden="true">${icon('left', 21)}</a></div>
    </article>`).join('')}</div></section>`;
}

export function renderFeed({ posts, status, running, category, archive, page, more, trends, quality = [] }) {
  const hero = !archive && page === 1 && category === 'all';
  const featured = hero ? (posts.find((post) => ['mobile', 'android', 'ai'].includes(post.category)) || posts[0]) : null;
  const rest = featured ? posts.filter((post) => post.id !== featured.id) : posts;
  const android = category === 'android';
  const lessons = android && page === 1 && !archive;
  const heading = archive ? 'آرشیو مطالب' : android ? 'مفاهیم اندروید' : 'نبضِ برنامه‌نویسی';
  const listHeading = android ? 'تازه‌های رسمی اندروید' : category === 'all' ? (archive ? 'همه مطالب' : 'تازه‌ترین مطالب') : categories[category];
  return layout(archive ? 'آرشیو' : 'خبرخوان برنامه‌نویسی', `<main id="main" class="wrap">
    <div class="masthead"><div><div class="today">${icon('clock', 16)}${longDate.format(new Date())}</div><h1>${heading}<span>.</span></h1>${archive ? '' : android ? '<p>درس‌های فارسی با مثال Kotlin و تازه‌های Android Developers</p>' : '<p>ترندهای گیت‌هاب، تازه‌های موبایل و هوش مصنوعی</p>'}</div><div class="mast-art" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div></div>
    ${nav(category, archive)}
    ${featured ? `<div class="hero${trends.length ? ' with-rail' : ''}">${card(featured, true)}${trendRail(trends)}</div>` : ''}
    ${quality.length ? `<section class="feed-list" aria-labelledby="quality-title"><div class="section-title"><h2 id="quality-title">ابزارهایی برای کیفیت کد</h2><a href="/?category=quality">همه ابزارها ${icon('left', 17)}</a></div><div class="cards">${quality.map((post) => card(post, false, true)).join('')}</div></section>` : ''}
    ${lessons ? androidShelf(false) : ''}
    ${rest.length ? `<section class="feed-list" aria-labelledby="list-title"><h2 id="list-title">${listHeading}</h2><div class="cards">${rest.map((post) => card(post, false, category === 'quality')).join('')}</div></section>` : !featured && !quality.length && !lessons && !hero ? empty(running, category, archive, page) : ''}
    ${hero ? androidShelf(true) : ''}
    ${page > 1 || more ? `<nav class="pages" aria-label="صفحه‌های مطالب">${page > 1 ? `<a href="${escape(feedLink(category, archive, page - 1))}">صفحه قبل</a>` : ''}<span>صفحه ${digits.format(page)}</span>${more ? `<a href="${escape(feedLink(category, archive, page + 1))}">مطالب قدیمی‌تر ${icon('left', 17)}</a>` : ''}</nav>` : ''}
  </main>`, status, running);
}

function repoDetail(post, text) {
  const facts = [post.rank !== null && ['رتبه در ترند', digits.format(post.rank)], post.language && ['زبان', post.language],
    post.stars !== null && ['کل ستاره‌ها', digits.format(post.stars)], post.starsToday !== null && ['ستاره در بازه ترند', digits.format(post.starsToday)]].filter(Boolean);
  const context = text.context || relevance(`${post.title} ${post.excerpt}`);
  const fallback = post.qualityFocus
    ? `این مخزن در گیت‌هاب با موضوع «${post.qualityFocus}» معرفی شده است. توضیح نویسندگان و پیوند مستندات در ادامه آمده است.`
    : post.excerpt || 'در فهرست ترند توضیحی برای این پروژه ثبت نشده است.';
  return `${facts.length ? `<dl class="facts">${facts.map(([label, amount]) => `<div><dt>${label}</dt><dd><bdi>${escape(amount)}</bdi></dd></div>`).join('')}</dl>` : ''}
    <h2>این پروژه چه می‌کند؟</h2>${paragraphs(post.qualityOverview || text.body || fallback)}
    ${post.qualityUsage ? `<h2>چطور به کیفیت کد کمک می‌کند؟</h2><p>${escape(post.qualityUsage)}</p>` : context ? `<h2>برای چه کسانی کاربرد دارد؟</h2><p>${escape(context)}</p>` : ''}
    ${post.rank ? `<h2>جایگاه در ترند گیت‌هاب</h2><p>این مخزن در زمان دریافت، رتبه ${digits.format(post.rank)} فهرست روزانه گیت‌هاب را داشت.${post.starsToday !== null ? ` گیت‌هاب ${digits.format(post.starsToday)} ستاره در بازه ترند گزارش کرده است.` : ''}</p>` : ''}`;
}

function paragraphs(text) {
  return text.split(/\n\s*\n/).filter(Boolean).map((part) => `<p dir="auto">${escape(part)}</p>`).join('');
}

function relevance(evidence) {
  const topics = [
    [/\b(android|jetpack)\b/i, 'این موضوع برای توسعه‌دهندگان اندروید مطرح است. نسخهٔ اندروید، وابستگی‌ها و سازگاری با ابزارهای پروژه را در منبع بررسی کنید.'],
    [/\b(ios|swiftui|xcode)\b/i, 'این موضوع برای توسعه‌دهندگان پلتفرم‌های اپل مطرح است. نسخهٔ Xcode، SDK و نسخه‌های پشتیبانی‌شده در ارزیابی کاربرد آن اهمیت دارند.'],
    [/\b(flutter|react native|kotlin multiplatform)\b/i, 'تیم‌های موبایل چندسکویی می‌توانند سازگاری این تغییر را با پلتفرم‌ها و نسخه‌های پروژهٔ خود ارزیابی کنند.'],
    [/\b(agents?|agentic)\b/i, 'این موضوع به ساخت و استفاده از عامل‌های هوش مصنوعی مربوط است. توسعه‌دهندگان می‌توانند نحوهٔ اتصال به ابزارها و کنترل دسترسی عامل را در مستندات بررسی کنند.'],
    [/\b(inference|llms?|machine learning|models?|pytorch)\b/i, 'تیم‌هایی که با مدل‌های هوش مصنوعی کار می‌کنند می‌توانند کاربرد، نیازهای اجرا و محدودیت‌های ذکرشده در منبع را با نیاز پروژه مقایسه کنند.'],
    [/\b(database|sql|postgres|sqlite)\b/i, 'این موضوع برای تیم‌هایی که لایهٔ دادهٔ نرم‌افزار را نگهداری می‌کنند مطرح است. سازگاری با موتور پایگاه داده و مسیر مهاجرت را در منبع بررسی کنید.'],
    [/\b(cli|command.line|terminal)\b/i, 'این مطلب به گردش کار خط فرمان مربوط است و برای کسانی کاربرد دارد که ابزارهای توسعه را در ترمینال یا اسکریپت‌های خود اجرا می‌کنند.'],
    [/\b(compiler|runtime|sdk|framework|library|release)\b/i, 'توسعه‌دهندگانی که این فناوری را در پروژه دارند می‌توانند تغییرهای نسخه و سازگاری وابستگی‌ها را پیش از به‌روزرسانی بررسی کنند.'],
  ];
  return topics.find(([pattern]) => pattern.test(evidence))?.[1];
}

function newsDetail(post, text, news) {
  const impact = {
    android: 'پیش از استفاده در اپ، نسخهٔ SDK و وابستگی‌های لازم را با مستندات رسمی و نسخهٔ فعلی پروژه مقایسه کنید.',
    mobile: 'توسعه‌دهندگان موبایل می‌توانند جزئیات و نسخه‌های ذکرشده در منبع را با ابزارها و نسخه‌های پروژه خود مقایسه کنند.',
    ai: 'برای ارزیابی کاربرد این خبر در پروژه، قابلیت‌ها، محدودیت‌ها و شرایط استفاده را در منبع بررسی کنید.',
    programming: 'اگر از ابزار یا فناوری مطرح‌شده در این خبر استفاده می‌کنید، جزئیات فنی و نسخه‌های مرتبط را در منبع بخوانید.',
  };
  const lesson = isAndroidPost(post) ? relatedAndroidLesson(`${post.title} ${post.excerpt}`) : null;
  const sections = text.sections || [];
  return `<h2>${text.localized ? 'گزارش فارسی خبر' : 'توضیح خبر'}</h2>${paragraphs(text.body || newsExcerpt(post.excerpt) || 'متن خبر هنوز در دسترس نیست.')}
    ${news?.kind === 'excerpt' ? '<p class="article-availability">این گزارش بر اساس توضیح کوتاهی است که از منبع دریافت شد.</p>' : ''}
    ${sections.length ? `<section class="news-sections" aria-label="جزئیات گزارش فارسی">${sections.map(({ heading, paragraphs: content }) => `<section><h3 dir="auto">${escape(heading)}</h3>${content.map((paragraph) => `<p dir="auto">${escape(paragraph)}</p>`).join('')}</section>`).join('')}</section>` : ''}
    ${post.points !== null ? `<p>این خبر هنگام دریافت ${digits.format(post.points)} رأی در Hacker News داشت.</p>` : ''}
    <h2>ارتباط با برنامه‌نویسی</h2><p>${escape(text.context || relevance(`${post.title} ${post.excerpt}`) || impact[post.category])}</p>
    ${text.example ? `<h2>مثال عملی در پروژه</h2>${paragraphs(text.example)}` : ''}
    ${lesson ? `<a class="lesson-reference" href="/android/${lesson.slug}">آموزش مرتبط با مثال · ${escape(lesson.title)} ${icon('left', 17)}</a>` : ''}`;
}

function renderTranslatedNews(blocks) {
  const content = [];
  let list = [];
  for (const { type, text } of blocks) {
    if (type === 'list') {
      list.push(`<li dir="auto">${escape(text)}</li>`);
      continue;
    }
    if (list.length) {
      content.push(`<ul>${list.join('')}</ul>`);
      list = [];
    }
    if (type === 'heading') content.push(`<h3 dir="auto">${escape(text)}</h3>`);
    else if (type === 'quote') content.push(`<blockquote dir="auto">${escape(text)}</blockquote>`);
    else if (type === 'table') {
      const rows = text.split('\n').map((line) => line.split('|').map(cell => `<td dir="auto">${escape(cell.trim())}</td>`).join(''));
      content.push(`<div class="news-table"><table aria-label="جدول مقاله"><tbody>${rows.map(row => `<tr>${row}</tr>`).join('')}</tbody></table></div>`);
    } else content.push(`<p dir="auto"${type === 'code' ? ' class="news-code-note"' : ''}>${escape(text)}</p>`);
  }
  if (list.length) content.push(`<ul>${list.join('')}</ul>`);
  return `<section class="translated-news" lang="fa" aria-labelledby="translated-news">
    <h2 id="translated-news">متن مقاله به فارسی</h2>${content.join('')}</section>`;
}

function newsSource(post, news, translated) {
  const licenseLink = translated ? ` · <a href="${escape(news.license)}" target="_blank" rel="noopener noreferrer">مجوز منبع</a>` : '';
  const attribution = translated ? `<p>ترجمهٔ ماشینی از «<bdi>${escape(post.title)}</bdi>» اثر <bdi>${escape(news.author || post.source)}</bdi>.
    ${new URL(news.publisherUrl).hostname === 'developer.android.com' ? 'برگرفته از محتوای منتشرشده توسط پروژهٔ متن‌باز اندروید.' : ''}
    ${news.blocks.some(({ type }) => type === 'code') ? 'نمونه‌کدها به فارسی توضیح داده شده‌اند.' : ''}</p>` : '';
  return `<footer class="news-source">${attribution}<a class="news-origin" href="${escape(news?.publisherUrl || post.url)}" target="_blank" rel="noopener noreferrer">صفحهٔ منبع ${icon('link', 17)}</a>${licenseLink}</footer>`;
}

export function renderPost(post, status, running) {
  const text = description(post);
  const category = post.qualityFocus ? 'quality' : isAndroidPost(post) ? 'android' : post.category;
  const repository = category === 'github' || category === 'quality';
  const news = post.news ? JSON.parse(post.news) : null;
  const fullText = !repository && fullNewsBlocks(news, post.newsTranslationHash, post.newsTranslation);
  const articleDate = post.qualityDate || (post.category === 'github' ? post.seen : post.published);
  return layout(text.title, `<main id="main" class="wrap reading"><a class="back" href="${escape(feedLink(category))}">بازگشت به ${categories[category]} ${icon('left', 17)}</a>
    <article><header class="article-header"><div class="card-meta">${topic(post, category === 'quality')}<time datetime="${articleDate}">${date.format(new Date(articleDate))}</time></div>
      <h1 dir="auto">${escape(text.title)}</h1><p class="byline"><bdi>${escape(post.qualityFocus || post.source)}</bdi>${post.qualityFocus || text.localized ? '' : ' · متن دریافتی از منبع'}</p>${text.intro && !post.qualityFocus ? `<p class="article-intro" dir="auto">${escape(text.intro)}</p>` : ''}
      </header>
    <div class="article-body">${repository ? repoDetail(post, text) : fullText
      ? `${renderTranslatedNews(fullText)}${newsSource(post, news, true)}<details class="news-analysis"><summary>گزارش و کاربرد برای برنامه‌نویس</summary>${newsDetail(post, text, news)}</details>`
      : `${newsDetail(post, text, news)}${newsSource(post, news, false)}`}
      ${repository && (text.localized || (post.qualityFocus && post.excerpt)) ? `<details><summary>متن اصلی دریافتی</summary><p dir="auto">${escape(post.title)}</p>${post.excerpt ? paragraphs(post.excerpt) : ''}</details>` : ''}
      ${repository ? `<a class="source-link" href="${escape(post.url)}" target="_blank" rel="noopener noreferrer">مشاهده مخزن ${icon('link', 18)}</a>` : ''}</div>
    </article></main>`, status, running);
}

function lessonCode(language, code) {
  return `<figure class="lesson-code"><figcaption><bdi>${escape(language)}</bdi><button type="button" data-copy-code>کپی کد</button></figcaption>
    <pre dir="ltr" tabindex="0" aria-label="نمونه کد"><code>${escape(code)}</code></pre></figure>`;
}

export function renderAndroidLesson(lesson, status, running) {
  const lab = androidLabs[lesson.slug];
  return layout(lesson.title, `<main id="main" class="wrap reading">
    <a class="back" href="${feedLink('android')}">بازگشت به مفاهیم اندروید ${icon('left', 17)}</a>
    <article><header class="article-header">
      <span class="topic" data-topic="android">${icon('android', 15)}${escape(lesson.label)}</span>
      <h1>${escape(lesson.title)}</h1><p class="article-intro">${escape(lesson.intro)}</p>
      <nav class="lesson-outline" aria-label="بخش‌های درس"><a href="#example">نمونهٔ پایه</a><a href="#project">سناریوی پروژه</a><a href="#exercise">تمرین و آزمون</a><a href="#references">منابع</a></nav></header>
    <div class="article-body">
      <h2>مفهوم و کاربرد</h2><p>${escape(lesson.concept)}</p>
      <h2 id="example">نمونهٔ پایه و پیش‌نیازها</h2><p>${escape(lesson.setup)}</p>
      ${lessonCode(lesson.language, lesson.code)}
      <h2>مثال چطور کار می‌کند؟</h2><ol>${lesson.steps.map((step) => `<li>${escape(step)}</li>`).join('')}</ol>
      <h2 id="project">سناریوی کامل‌تر در پروژه</h2><p>${escape(lab.scenario)}</p>
      <div class="lesson-walkthrough">${lab.walkthrough.map(([heading, detail]) => `<section><h3>${escape(heading)}</h3><p>${escape(detail)}</p></section>`).join('')}</div>
      <h3>${escape(lab.exampleTitle)}</h3>${lessonCode(lesson.language, lab.code)}<p>${escape(lab.integration)}</p>
      <h2 id="exercise">تمرین و نتیجهٔ مورد انتظار</h2><p>${escape(lesson.exercise)}</p>
      <h3>چک‌لیست آزمون</h3><ul>${lab.checks.map((check) => `<li>${escape(check)}</li>`).join('')}</ul>
      <h2 id="references">مستندات رسمی</h2><ul class="lesson-sources">${lesson.sources.map(([label, url]) => `<li><a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} ${icon('link', 17)}</a></li>`).join('')}</ul>
    </div></article></main>`, status, running);
}

export function renderMissing(status, running) {
  return layout('صفحه پیدا نشد', `<main id="main" class="wrap"><section class="empty"><h1>صفحه پیدا نشد</h1><a href="/">بازگشت به خبرخوان</a></section></main>`, status, running);
}
