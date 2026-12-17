import { fetchText, postId, shorten } from './sources.mjs';

const curated = [
  ['detekt/detekt', 'تحلیل ایستای کاتلین', 'Detekt قواعدی برای بررسی ایستای کد Kotlin دارد و به شناسایی پیچیدگی، الگوهای مسئله‌دار و عدول از قواعد تیم کمک می‌کند.', 'برای پروژه‌های اندروید و سایر پروژه‌های Kotlin، ابتدا چند قاعدهٔ مناسب تیم را در Gradle فعال کنید و بررسی آن‌ها را در CI اجرا کنید. در پروژهٔ قدیمی می‌توانید بدهی موجود را مبنا قرار دهید و تمرکز را بر تغییرات تازه بگذارید.'],
  ['realm/SwiftLint', 'لینت سوئیفت', 'SwiftLint قواعد سبک و کیفیت کد Swift را بررسی می‌کند. تیم می‌تواند قواعد را با نیاز پروژه و قراردادهای کدنویسی خودش هماهنگ کند.', 'در پروژهٔ iOS، بررسی را با همان نسخه و تنظیمات برای همه اجرا کنید؛ مثلاً آن را در CI قرار دهید تا پیش از ادغام، بازخورد یکسان به اعضای تیم برسد.'],
  ['cashapp/paparazzi', 'تست تصویری اندروید', 'Paparazzi برای گرفتن و مقایسهٔ تصویر رابط اندروید در تست‌های JVM به کار می‌رود. برای اجزای Views و Compose می‌توان نمونهٔ تصویری ثبت کرد.', 'با یک صفحهٔ پرتغییر شروع کنید و تصویر حالت‌های مهم مثل خطا، متن بلند و تم تاریک را ثبت کنید. تغییرات تصاویر را در بازبینی کد کنار تغییرات رابط بررسی کنید.'],
  ['biomejs/biome', 'لینت و قالب‌بندی وب', 'Biome مجموعه‌ای برای قالب‌بندی و تحلیل ایستای کد است و در پروژه‌های JavaScript و TypeScript می‌تواند بخشی از بررسی سبک و کیفیت را یکپارچه کند.', 'در مهاجرت از تنظیمات موجود، ابتدا خروجی قالب‌بندی و قواعد لازم را روی یک ماژول مقایسه کنید. سپس بررسی را در CI فعال کنید تا تنظیمات تیم به‌صورت مشترک اجرا شود.'],
  ['astral-sh/ruff', 'لینت و قالب‌بندی پایتون', 'Ruff یک لینتر و قالب‌بند Python است. قواعدی برای مشکلات رایج، سبک کد و برخی بهبودهای قابل اصلاح دارد.', 'قواعد را متناسب با نسخهٔ Python پروژه در pyproject.toml تنظیم کنید. در بازبینی اولیه، اصلاح‌های خودکار را جدا از تغییرات رفتاری بررسی و تست‌ها را اجرا کنید.'],
  ['vitest-dev/vitest', 'تست واحد جاوااسکریپت', 'Vitest چارچوب تست برای پروژه‌های JavaScript و TypeScript است و با گردش کار Vite و تنظیمات ماژول‌های آن سازگاری دارد.', 'برای ماژول‌های دارای منطق واضح، ورودی‌های مرزی و خروجی قابل انتظار را به تست واحد تبدیل کنید. تست‌ها را در تغییرات مربوط به همان ماژول و در CI اجرا کنید.'],
  ['microsoft/playwright', 'تست مرورگر', 'Playwright برای خودکارسازی مرورگر و آزمون مسیرهای کاربر در برنامهٔ وب به کار می‌رود. می‌تواند رفتار برنامه را در چند موتور مرورگر بررسی کند.', 'برای چند مسیر ضروری مثل ورود، جست‌وجو یا ذخیرهٔ فرم، آزمون سرتاسری با دادهٔ آزمایشی تعریف کنید. تست واحد را برای منطق داخلی و این ابزار را برای رفتار قابل مشاهدهٔ کاربر به کار ببرید.'],
  ['pre-commit/pre-commit', 'بررسی پیش از کامیت', 'pre-commit چارچوبی برای تنظیم و اجرای بررسی‌های Git پیش از ثبت کامیت است. نسخهٔ ابزارها و دامنهٔ بررسی در تنظیم مشترک پروژه می‌ماند.', 'قالب‌بندی و کنترل‌های سریع را روی فایل‌های تغییرکرده اجرا کنید. بررسی‌های ضروری را در CI هم اجرا کنید تا نتیجه به تنظیم سیستم هر توسعه‌دهنده وابسته نباشد.'],
  ['pyrefly-org/pyrefly', 'بررسی نوع پایتون', 'Pyrefly یک ابزار بررسی نوع برای Python است. از نوع‌گذاری کد برای پیدا کردن ناسازگاری در فراخوانی‌ها و قرارداد ماژول‌ها استفاده می‌کند.', 'بررسی نوع را در یک ماژول با مرز روشن شروع کنید. پیام‌های ابزار را برای بهبود امضاهای توابع و قراردادهای داده به کار ببرید و پوشش تست را حفظ کنید.'],
  ['ktlint/ktlint', 'قالب‌بندی کاتلین', 'ktlint یک لینتر و قالب‌بند Kotlin است و می‌تواند قرارداد سبک کد را در پروژه‌های Kotlin یکسان کند.', 'پیکربندی تیم را در پروژه ثبت کنید و اجرای قالب‌بندی را از بررسی CI جدا کنید. در کدبیس قدیمی یک تغییر مستقل برای قالب‌بندی، بازبینی تغییرهای بعدی را ساده‌تر می‌کند.'],
];

const topics = [
  ['linter', 'لینت و تحلیل کد', 'مستندات قواعد پشتیبانی‌شده را با زبان و نسخهٔ پروژه مقایسه کنید و روی یک شاخهٔ آزمایشی خطاهای گزارش‌شده را مرور کنید.'],
  ['unit-testing', 'تست واحد', 'برای ارزیابی، یک رفتار مرزی پروژه را با این ابزار تست کنید و بررسی کنید اجرای تست در محیط توسعه و CI نتیجهٔ یکسان داشته باشد.'],
  ['code-coverage', 'پوشش آزمون', 'گزارش ابزار را برای پیدا کردن مسیرهای مهم بدون آزمون به کار ببرید. کیفیت آزمون را با رفتارهایی که بررسی می‌کند بسنجید.'],
  ['type-checker', 'بررسی نوع', 'ابزار را روی محیط کوچک آزمایشی اجرا کنید و سازگاری آن را با نوع‌گذاری‌ها و وابستگی‌های پروژه بررسی کنید.'],
];

function savePick(db, { name, focus, overview, usage, stamp, language = null, stars = null, excerpt = '' }) {
  const url = `https://github.com/${name}`;
  db.exec('BEGIN IMMEDIATE');
  try {
    const id = db.prepare('SELECT id FROM posts WHERE url = ? COLLATE NOCASE').get(url)?.id || postId(url.toLowerCase());
    db.prepare(`INSERT OR IGNORE INTO posts
      (id,category,url,title,source,published,seen,stars,language,excerpt,fingerprint)
      VALUES (?, 'github', ?, ?, 'GitHub', ?, ?, ?, ?, ?, ?)`)
      .run(id, url, name, stamp, stamp, stars, language, excerpt, name.toLowerCase());
    db.prepare(`INSERT INTO quality_picks (post_id,added,focus,overview,usage) VALUES (?,?,?,?,?)
      ON CONFLICT(post_id) DO UPDATE SET focus=excluded.focus,overview=excluded.overview,usage=excluded.usage`)
      .run(id, stamp, focus, overview, usage);
    db.exec('COMMIT');
    return id;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function seedQuality(db, stamp = new Date().toISOString()) {
  for (const [name, focus, overview, usage] of curated) savePick(db, { name, focus, overview, usage, stamp });
}

export async function discoverQuality(db, now, day) {
  const [topic, focus, usage] = topics[Math.floor(Date.parse(day) / 86_400_000) % topics.length];
  const after = new Date(+now - 183 * 86_400_000).toISOString().slice(0, 10);
  const url = new URL('https://api.github.com/search/repositories');
  url.search = new URLSearchParams({ q: `topic:${topic} stars:>=300 pushed:>=${after} archived:false fork:false`, sort: 'stars', per_page: '30' });
  const result = await fetchText(url, 'json', { Accept: 'application/vnd.github+json' });
  if (!Array.isArray(result.items)) throw new Error('Invalid quality repository search results');
  const known = db.prepare('SELECT 1 FROM quality_picks JOIN posts ON posts.id=quality_picks.post_id WHERE posts.url=? COLLATE NOCASE');
  const selected = result.items.find((repo) => typeof repo.description === 'string' && repo.description.trim()
    && /^[\w.-]+\/[\w.-]+$/.test(repo.full_name) && !repo.archived && !repo.fork && !repo.disabled
    && !known.get(`https://github.com/${repo.full_name}`));
  if (!selected) return;
  const id = savePick(db, {
    name: selected.full_name, focus, usage, stamp: now.toISOString(),
    overview: '',
    excerpt: shorten(selected.description, 450), stars: selected.stargazers_count ?? null, language: selected.language || null,
  });
  return db.prepare("SELECT * FROM posts WHERE id=? AND category='github' AND rank IS NULL").get(id);
}
