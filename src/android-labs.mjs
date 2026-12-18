export const androidLabs = {
  'biometric-compose': {
    scenario: 'یک کاربر دو یادداشت خصوصی دارد. بعد از تأیید هویت، فقط همان یادداشت انتخاب‌شده باز می‌شود. بیرون رفتن از صفحه یا قرار گرفتن اپ در پس‌زمینه باید نمایش یادداشت را به حالت قفل برگرداند. این بخش صفحهٔ واقعی را به UnlockNoteButton مثال اول وصل می‌کند.',
    walkthrough: [
      ['قرارداد صفحه', 'مسیر ناوبری شناسهٔ یادداشت را می‌دهد و Repository بدنهٔ یادداشت را تهیه می‌کند. در این مثال متن از بیرون تزریق می‌شود تا بتوان رفتار رابط را با دادهٔ آزمایشی سنجید. در اپ واقعی می‌توانید بارگذاری دادهٔ حساس را هم تا موفقیت احراز هویت عقب بیندازید.'],
      ['دورۀ اعتبار قفل‌گشایی', 'نتیجهٔ موفقیت را با remember و بر اساس شناسهٔ یادداشت نگه دارید. با رفتن به پس‌زمینه ON_STOP دوباره قفل می‌کند. وضعیت قفل‌گشایی نباید در SavedStateHandle یا rememberSaveable ذخیره شود، چون بازیابی رابط می‌تواند محتوای خصوصی را بدون تأیید دوباره نمایش دهد.'],
      ['خطا و محدودیت', 'لغو و خطای نهایی کاربر را در صفحهٔ قفل نگه می‌دارند. اگر عملیات واقعاً محرمانه است، قفل رابط فقط بخشی از طراحی است. برای محافظت رمزنگاری‌شدهٔ داده، از کلید احراز هویت‌شونده و CryptoObject با نوع بیومتریک سازگار استفاده کنید. در UI دربارهٔ موفقیت سرور ادعایی نکنید.'],
    ],
    exampleTitle: 'نمایش یادداشت و قفل دوباره هنگام خروج',
    code: `import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect

@Composable
fun PrivateNoteScreen(noteId: Long, noteText: String) {
    var unlocked by remember(noteId) { mutableStateOf(false) }
    var message by remember(noteId) { mutableStateOf("") }

    LifecycleEventEffect(Lifecycle.Event.ON_STOP) {
        unlocked = false
        message = ""
    }

    Column {
        if (unlocked) {
            Text(noteText)
        } else {
            Text("یادداشت قفل است")
            UnlockNoteButton(
                onUnlock = { unlocked = true },
                onDenied = { message = "احراز هویت کامل نشد" },
            )
            if (message.isNotBlank()) Text(message)
        }
    }
}`,
    integration: 'PrivateNoteScreen را در مقصد جزئیات قرار دهید و با UnlockNoteButton در همان بسته نگه دارید. وابستگی lifecycle-runtime-compose برای LifecycleEventEffect لازم است. در این تمرین برای تست از متن ساختگی استفاده کنید.',
    checks: ['ورود به صفحه فقط پیام «یادداشت قفل است» را نشان دهد. لغو از پنجرهٔ سیستم نباید متن خصوصی را نمایش دهد.', 'پس از تأیید، یادداشت A باز شود. رفتن به یادداشت B یا خروج به صفحهٔ اصلی دستگاه و بازگشت، درخواست تازه ایجاد کند.', 'دستگاه بدون الگو یا بیومتریک سازگار باید مسیر خطا داشته باشد. نبودن قابلیت را با تبدیل خودکار حالت به موفقیت جبران نکنید.'],
  },
  'android-18-beta': {
    scenario: 'یک اپ گفتگو را روی نسخهٔ پایدار و Android 18 Beta 2 با همان APK می‌سنجیم. دغدغهٔ اول پاسخ مستقیم به اعلان در زمان پخش رسانه است. دغدغهٔ دوم رفتار اپ پس از چند دقیقه پس‌زمینه و برگشت به فهرست گفتگوهاست.',
    walkthrough: [
      ['ماتریس آزمایش', 'یک دستگاه یا AVD پایدار و یک AVD بتا لازم است. در دور اول همان APK با targetSdk موجود روی هر دو نصب شود. این دور تغییرهای خود سیستم را در معرض دید می‌گذارد. برای دور بعد، APK هدف‌گذاری API 38 را فقط بعد از بررسی یادداشت‌های سازگاری آماده کنید.'],
      ['روش مقایسه', 'دادهٔ آزمایشی، تعداد پیام، اتصال شبکه و مسیر انجام تست را هم‌سطح نگه دارید. هر اجرا را با نسخهٔ سیستم، شمارهٔ ساخت، RAM و وضعیت پخش رسانه یادداشت کنید. خروجی dumpsys را در چند نقطه بگیرید. مقدار مطلق RAM در دو دستگاه متفاوت به تنهایی نشانهٔ رگرسیون نیست.'],
      ['حکم دربارهٔ رگرسیون', 'اگر دکمهٔ ارسال فقط روی بتا پشت صفحه‌کلید پنهان ماند، نتیجهٔ مورد انتظار، مراحل بازتولید، ضبط صفحه و شمارهٔ ساخت را ثبت کنید. اگر فقط با تغییر targetSdk رخ داد آن را زیر تغییرهای رفتاری هدف‌گذاری دسته‌بندی کنید. شکست دریافت شبکه یا دادهٔ ناسازگار را از رفتار UI جدا ثبت کنید.'],
    ],
    exampleTitle: 'ثبت اطلاعات همان AVD پیش و پس از سناریو',
    code: `# PowerShell روی ویندوز، پس از انتخاب سریال از adb devices
$device = 'emulator-5554'
$package = 'com.example.chat'
adb -s $device shell getprop ro.build.version.sdk
adb -s $device shell getprop ro.build.id
adb -s $device shell dumpsys meminfo $package > before.txt
Read-Host 'سناریوی دریافت اعلان، پاسخ و بازگشت به گفتگو را اجرا کنید'
adb -s $device shell dumpsys meminfo $package > after.txt
adb -s $device logcat -d -s AndroidRuntime > android-runtime.txt`,
    integration: 'این دستورها را در پوشهٔ آزمایشی یک اجرا بزنید و برای دستگاه دوم پوشهٔ جدا در نظر بگیرید. از حساب‌ها و پیام‌های آزمایشی استفاده کنید، چون گزارش خام دستگاه ممکن است شامل اطلاعات مربوط به اجراهای دیگر باشد.',
    checks: ['در هر دور، شمارهٔ API و Build ID ثبت شده باشد. روی بتا، شمارهٔ API مورد انتظار ۳۸ است.', 'با پخش رسانه و بدون آن، متن چندخطی وارد کنید. کادر ورودی و کنترل ارسال قابل دسترسی باشند و پیام پس از یک بار لمس دوباره ارسال نشود.', 'پس از پس‌زمینه و بازگشت، شکست همگام‌سازی، خروج فرایند یا بازنشانی رابط را جدا گزارش کنید و نتیجه را با حداقل سه تکرار بسنجید.'],
  },
  'appstate-transform': {
    scenario: 'داشبورد وظایف دو ورودی دارد: مجموعهٔ کارها و کلید «فقط انجام‌شده‌ها». فهرست و شمارندهٔ کنار آن باید از یک خروجی محاسبه شوند تا در زمان تغییر هم‌زمان ورودی‌ها، نتیجهٔ هر دو بخش هم‌خوان بماند.',
    walkthrough: [
      ['ورودی واکنشی', 'فهرست وظایف و فیلتر را به صورت State در نظر بگیرید. Transform فقط خواندن‌های State داخل بلوک را دنبال می‌کند. اگر ورودی از شبکه Flow است، اتصال آن به State را در یک لایهٔ روشن و با سیاست آغاز و توقف مشخص انجام دهید.'],
      ['قیمت محاسبه', 'فیلتر کردن یک مجموعهٔ کوچک یک عملیات مشتق‌شدهٔ ساده است. اجرای query، ارسال درخواست یا ثبت رویداد را داخل بدنهٔ محاسبه قرار ندهید. بلوک ممکن است دوباره اجرا شود. برای side effect از API مناسب مثل LaunchedEffect در همان معماری و با کلید روشن استفاده کنید.'],
      ['مالک طول عمر', 'برای یک داشبورد وابسته به صفحه، ViewModel و viewModelScope طول عمر مناسبی دارند. ابطال scope باعث می‌شود کار بعد از خروج دائمی صفحه ادامه نداشته باشد. در برنامه‌ای که همین قرارداد را با StateFlow و combine دارد، مهاجرت را ابتدا در یک ماژول آزمایشی بسنجید.'],
    ],
    exampleTitle: 'فیلتر و شمارنده از یک خروجی مشترک',
    code: `import androidx.appstate.transform.transform
import androidx.compose.runtime.State
import kotlinx.coroutines.CoroutineScope

data class LabTask(val title: String, val done: Boolean)
data class TaskBoard(val rows: List<LabTask>, val completed: Int)

fun taskBoard(
    tasks: State<List<LabTask>>,
    completedOnly: State<Boolean>,
    scope: CoroutineScope,
): State<TaskBoard> = transform(
    initialValue = TaskBoard(emptyList(), 0),
    scope = scope,
) {
    val allTasks = tasks.value
    val onlyDone = completedOnly.value
    TaskBoard(
        rows = if (onlyDone) allTasks.filter(LabTask::done) else allTasks,
        completed = allTasks.count(LabTask::done),
    )
}`,
    integration: 'در ViewModel یک بار taskBoard را بسازید و State برگشتی را به صفحه بدهید. در کد مصرف‌کننده، rows منبع فهرست و completed منبع شمارنده است. عدد completed بر اساس کل فهرست محاسبه می‌شود، پس با تغییر نمایش فیلتر ثابت می‌ماند.',
    checks: ['برای دو وظیفه که یکی کامل شده، قبل از فیلتر دو ردیف و شمارندهٔ یک ثبت شود. پس از فعال کردن فیلتر، یک ردیف و همان شمارندهٔ یک دیده شود.', 'با تکمیل وظیفهٔ دوم وقتی فیلتر روشن است، یک بار مقدار تازه را منتشر کنید. بعد از محاسبهٔ وضعیت، دو ردیف و شمارندهٔ دو انتظار می‌رود.', 'ورودی را به‌عنوان فهرست جدید منتشر کنید و یک نسخهٔ MutableList را درجا عوض نکنید. مقدار اولیه را در آزمون از نخستین خروجی واقعی تمیز دهید.'],
  },
  'compose-flexbox': {
    scenario: 'فهرست خبر چند برچسب کوچک دارد و پنج تا هفت گزینهٔ فیلتر نشان می‌دهد. کاربر روی «اندروید» می‌زند، در حالت عمودی یک ردیف اضافه می‌شود و بعد با باز کردن گوشی تاشو گزینه‌ها در عرض بزرگ‌تر قرار می‌گیرند. انتخاب باید در هر دو حالت ثابت مفهومی داشته باشد.',
    walkthrough: [
      ['مرز مسئولیت‌ها', 'TopicFilters درس اول فقط چیدمان و رویداد لمس را برمی‌گرداند. صفحهٔ میزبان مالک انتخاب و تابع فیلتر داده است. انتخاب را به شکل کلید مستقل از شمارهٔ ردیف نگه دارید، چون شمارهٔ ردیف با عرض پنجره تغییر می‌کند.'],
      ['چرا FlexBox در این نقطه؟', 'تعداد چیپ‌ها کم است و چیدمان هر چیپ به طول عنوان و خط موجود بستگی دارد. برای ده‌ها یا صدها کارت خبر، از چیدمان Lazy استفاده کنید. FlexBox در این مثال فقط کنترل‌های فیلتر را می‌چیند.'],
      ['نگهداری انتخاب', 'rememberSaveable برای انتخاب کوتاه و محلی مناسب است و بازیابی آن به امکان ذخیرهٔ نوع داده مربوط است. اگر فیلتر قرار است در صفحات دیگر، بعد از راه‌اندازی دوبارهٔ اپ یا برای کاربر دیگری باقی بماند، قرارداد وضعیت را در ViewModel یا DataStore تعریف کنید.'],
    ],
    exampleTitle: 'وصل کردن چیپ‌ها به داده و نمایش حالت خالی',
    code: `import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue

data class TopicArticle(val id: Long, val topic: String, val title: String)

@Composable
fun FilteredNews(articles: List<TopicArticle>) {
    var selected by rememberSaveable { mutableStateOf<String?>(null) }
    val topics = articles.map(TopicArticle::topic).distinct()
    val visible = articles.filter { selected == null || it.topic == selected }

    Column {
        TopicFilters(topics, selected) { clicked ->
            selected = if (selected == clicked) null else clicked
        }
        if (visible.isEmpty()) Text("مطلبی پیدا نشد")
        LazyColumn {
            items(visible, key = TopicArticle::id) { article -> Text(article.title) }
        }
    }
}`,
    integration: 'کد را کنار TopicFilters از مثال اول بگذارید. برای نمونه سه خبر با شناسه‌های متفاوت و موضوع‌های «اندروید» و «هوش مصنوعی» به FilteredNews بدهید. در پروژه‌ای با جریان دادهٔ بزرگ، فیلتر را در لایهٔ وضعیت صفحه اجرا کنید.',
    checks: ['فشار دادن یک موضوع فقط خبرهای آن موضوع را نشان دهد. فشار دوباره روی همان چیپ انتخاب را بردارد و همهٔ خبرها برگردند.', 'با کاراکترهای فارسی و فونت بزرگ، چیپ‌ها در پنجرهٔ ۳۶۰ dp جا شوند و با کشیدن پنجره به ۸۴۰ dp انتخاب تغییر نکند.', 'فهرست آزمون شناسه‌های تکراری نداشته باشد. اگر منبع به‌روز شد و موضوع انتخاب‌شده حذف شد، حالت خالی را ببینید و سیاست دلخواه برای پاک کردن فیلتر را مشخص کنید.'],
  },
  'navigation-3': {
    scenario: 'لینک خبر می‌تواند در مرورگر، اعلان یا پیام دریافت شود. اگر لینک معتبر باشد، اپ باید در صفحهٔ همان خبر باز شود و Back بتواند فهرست را نشان دهد. لینک خراب نباید یک مقصد فاقد شناسه بسازد.',
    walkthrough: [
      ['طراحی پشته', 'برای شروع از یک لینک معتبر، پشتهٔ مورد نظر [NewsList, NewsArticle(id)] است. باز کردن لینک در یک اپ از قبل باز، به معنی اضافه شدن مقصد روی پشته یا تغییر پشته طبق سیاست محصول است. در این تمرین، فهرست ریشه می‌ماند.'],
      ['مرز ورودی', 'مسیرهای خارجی را قبل از ساخت NavKey بررسی کنید. scheme، میزبان، ساختار path و نوع شناسه را جدا کنترل کنید. حتی بعد از معتبر بودن لینک، Repository باید پاسخ «پیدا نشد» یا خطای دسترسی را مدیریت کند. لینک معتبر معادل داشتن دسترسی به داده نیست.'],
      ['اتصال به سیستم', 'در نسخهٔ واقعی، نام دامنهٔ خودتان را در intent-filter و فایل assetlinks.json تنظیم کنید. اگر Activity با onNewIntent ورودی تازه می‌گیرد، لینک جدید را به مدل ناوبری تحویل دهید. ورود از cold start، بازگشت از پس‌زمینه و دریافت دوبارهٔ همان لینک را جدا بسنجید.'],
    ],
    exampleTitle: 'تبدیل URI بیرونی به شناسهٔ معتبر خبر',
    code: `import android.content.Intent

fun articleId(intent: Intent?): Long? {
    if (intent == null || intent.action != Intent.ACTION_VIEW) return null
    val uri = intent.data ?: return null
    if (uri.scheme != "https" || uri.host != "news.example.com") return null

    val segments = uri.pathSegments
    if (segments.size != 2 || segments[0] != "article") return null
    return segments[1].toLongOrNull()?.takeIf { it > 0 }
}

// در سطح مقصد ناوبری، پس از دریافت شناسهٔ معتبر:
// val route = NewsArticle(id)
// if (pages.lastOrNull() != route) pages.add(route)`,
    integration: 'articleId(intent) را در Activity یا لایهٔ دریافت لینک فراخوانی کنید. اگر شناسه موجود بود، آن را به NewsNavigation بدهید و یک بار به کلید مقصد تبدیل کنید. از اجرای pages.add در بدنهٔ بدون کنترل یک composable اجتناب کنید، چون بازترکیب می‌تواند چند بار رخ دهد.',
    checks: ['ورودی https://news.example.com/article/42 باید ۴۲ بدهد. مسیر /article/abc، شناسهٔ ۰ و میزبان متفاوت باید null بدهند.', 'روی دستگاه اپ را ببندید و از لینک معتبر وارد شوید. ابتدا جزئیات ۴۲ دیده شود و Back به فهرست برسد.', 'همان لینک را دوباره در حال نمایش خبر ۴۲ بفرستید. نباید دو نسخه از همان مقصد وارد پشته شوند. خبر ناموجود باید حالت خطای قابل بازگشت داشته باشد.'],
  },
  'adaptive-list-detail': {
    scenario: 'فهرست وظایف برای مرور پیاپی چند آیتم دائماً در دسترس است. در پنجرهٔ بزرگ، کلیک روی وظایف جزئیات سمت دیگر را عوض می‌کند و بازگشت باید فهرست را در وضعیت قابل پیش‌بینی نگه دارد. در پنجرهٔ کوچک، همان انتخاب به یک صفحهٔ جزئیات تبدیل می‌شود.',
    walkthrough: [
      ['ورودی یکسان برای هر اندازه', 'مقصدها و شناسه‌ها در هر دو شکل نمایش یکسان هستند. اگر کاربر تبلت را وارد split screen کند، Scene جدید فقط نحوهٔ نمایش مقصد فعال را تعیین می‌کند. ایجاد NavController یا پشتهٔ جدا برای هر اندازه باعث از دست رفتن تاریخچه می‌شود.'],
      ['سیاست انتخاب پشت سر هم', 'در UI دوپنلی، تصمیم بگیرید هر لمس به تاریخچهٔ مرور اضافه شود یا جزئیات جاری را جایگزین کند. در این تمرین، جایگزینی انجام می‌شود تا بعد از مرور چند وظیفه، یک بار بازگشت به فهرست کافی باشد. برای هر محصول ممکن است سیاست متفاوت باشد.'],
      ['حالت و دسترسی', 'انتخاب را از کلید صفحه استخراج کنید و وضعیت highlight آیتم را به دادهٔ قابل مشاهده وصل کنید. وضعیت اسکرول، تمرکز صفحه‌کلید و گزینهٔ انتخاب‌شده را در تغییر اندازه جدا بسنجید. اگر جزئیات ویرایش‌پذیر است، تصمیم بگیرید تغییر آیتم با پیش‌نویس ذخیره‌نشده چه رفتاری داشته باشد.'],
    ],
    exampleTitle: 'جایگزینی جزئیات بدون انباشته شدن صفحه‌ها',
    code: `import androidx.compose.runtime.snapshots.Snapshot
import androidx.navigation3.runtime.NavKey

// همان NewsArticle از مثال Navigation 3 را در همین بسته به کار ببرید.
private fun selectTask(pages: MutableList<NavKey>, id: Long) {
    val next = NewsArticle(id)
    Snapshot.withMutableSnapshot {
        val selected = pages.lastOrNull()
        if (selected != next) {
            if (selected is NewsArticle) pages.removeLastOrNull()
            pages.add(next)
        }
    }
}

// در onClick ردیف فهرست:
// selectTask(pages, task.id)`,
    integration: 'این تابع برای همان پشتهٔ ساده‌ای نوشته شده که NewsList را در ابتدا دارد. آن را به کلیک ردیف در نمونهٔ اول وصل کنید. Snapshot با هم اعمال شدن حذف و اضافه را برای State مشاهده‌شده تضمین می‌کند. در برنامهٔ دارای دیالوگ یا مقصد سوم، سیاست جایگزینی را متناسب با شکل پشته بازنگری کنید.',
    checks: ['در حالت عریض، وظیفهٔ ۱۱ و سپس ۱۲ را انتخاب کنید. فهرست باقی بماند و پنل جزئیات روی ۱۲ باشد.', 'با بازگشت از ۱۲، مستقیماً به فهرست برسید. انتخاب دوبارهٔ ۱۲ عملیات تکراری روی پشته انجام ندهد.', 'در حالت کوچک جزئیات را باز کنید و تا حالت بزرگ تغییر عرض دهید. شناسهٔ انتخاب‌شده و در صورت پیاده‌سازی، وضعیت اسکرول فهرست را مقایسه کنید.'],
  },
  'lifecycle-stateflow': {
    scenario: 'هنگام باز کردن فهرست یادداشت‌ها، خواندن از Repository ممکن است طول بکشد، موفق شود یا با خطا تمام شود. صفحه باید برای هر نتیجه وضعیت واضحی داشته باشد و بعد از Retry به درخواست تازه وصل شود.',
    walkthrough: [
      ['مدل وضعیت', 'Loading برای خواندن اولیه و تلاش دوباره است. Ready فهرست را برمی‌گرداند و Empty را می‌توان از خالی بودن همان فهرست تشخیص داد. Failed پیام قابل ارائه را حمل می‌کند. رابط باید فقط بر اساس این وضعیت و از یک نقطه تصمیم بگیرد.'],
      ['لغو جست‌وجوی قبلی', 'در یک صفحهٔ ساده، retry جریان تازه‌ای می‌سازد. flatMapLatest جریان قبلی را با دریافت درخواست تازه لغو می‌کند. این رفتار با یک Repository که از coroutine و لغو پشتیبانی می‌کند مفید است. اگر فراخوانی قدیمی در لایهٔ شبکه قابل لغو نیست، برای استفاده از نتایج قدیمی کنترل شناسهٔ درخواست در نظر بگیرید.'],
      ['زنده بودن دریافت', 'در UI از collectAsStateWithLifecycle استفاده کنید. stateIn با WhileSubscribed جریان بالادستی را فقط هنگام نیاز فعال نگه می‌دارد. مقدار قبلی تا وقتی دادهٔ تازه برسد می‌تواند در replay بماند. اگر محصول نمایش دوبارهٔ Loading بعد از بازگشت را لازم می‌داند، سیاست freshness و replay را جدا تعریف کنید.'],
    ],
    exampleTitle: 'ViewModel با وضعیت بارگذاری، خطا و تلاش دوباره',
    code: `import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.onStart
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update

interface NoteRepository {
    fun observeTitles(): Flow<List<String>>
}

sealed interface NotesUi {
    data object Loading : NotesUi
    data class Ready(val titles: List<String>) : NotesUi
    data class Failed(val message: String) : NotesUi
}

@OptIn(ExperimentalCoroutinesApi::class)
class NotesViewModel(private val repository: NoteRepository) : ViewModel() {
    private val request = MutableStateFlow(0)
    val ui = request.flatMapLatest {
        repository.observeTitles()
            .map<List<String>, NotesUi> { NotesUi.Ready(it) }
            .onStart { emit(NotesUi.Loading) }
            .catch { emit(NotesUi.Failed("خواندن یادداشت‌ها موفق نبود")) }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), NotesUi.Loading)

    fun retry() = request.update { it + 1 }
}`,
    integration: 'در صفحه، ui را با collectAsStateWithLifecycle بخوانید، برای Ready عنوان‌ها یا پیام خالی را نمایش دهید و دکمهٔ «تلاش دوباره» را به retry وصل کنید. برای ساخت ViewModel دارای Repository از Factory یا تزریق وابستگی پروژه استفاده کنید؛ در آزمون می‌توانید مستقیماً یک Repository ساختگی ارسال کنید.',
    checks: ['Repository آزمایشی ابتدا با کمی تأخیر فهرست برگرداند. رابط باید Loading و بعد Ready را نمایش دهد.', 'در اجرای دوم، یک خطای کنترل‌شده بفرستید. Failed نمایش داده شود و پس از Retry و پاسخ موفق، فهرست جای آن را بگیرد.', 'چند بار سریع Retry را بزنید و نتیجهٔ آخر را بررسی کنید. با بردن صفحه به پس‌زمینه و برگشت، وضعیت را با سیاست جریان بالادستی مقایسه کنید.'],
  },
  'edge-to-edge': {
    scenario: 'یک فرم ویرایش یادداشت داریم. وقتی صفحه‌کلید باز است، کاربر باید همچنان بتواند عنوان را ببیند و با اسکرول به دکمهٔ ذخیره برسد. رندر پس‌زمینهٔ تمام‌پنجره از جابه‌جایی ناخواستهٔ کنترل‌ها جدا می‌ماند.',
    walkthrough: [
      ['مسئول inset', 'پس‌زمینه در بیرونی‌ترین سطح کشیده می‌شود و لایهٔ فرم فاصلهٔ نوار سیستم، بریدگی و صفحه‌کلید را اعمال می‌کند. اگر صفحه از Scaffold والد padding می‌گیرد، تصمیم بگیرید مسئول insets والد است یا فرزند. هر دو لایه نباید همان پدینگ را حساب کنند.'],
      ['ترتیب modifier', 'اول ناحیهٔ پنجره را به فرم می‌دهیم. سپس پدینگ‌های سیستمی و IME اعمال می‌شوند تا ارتفاع قابل اسکرول مشخص شود. ترتیب modifier بر اندازهٔ ناحیهٔ اسکرول اثر دارد و برای فرم بلند اهمیت بیشتری دارد.'],
      ['وضعیت فرم', 'rememberSaveable متن کوتاه تمرین را هنگام تغییر پیکربندی نگه می‌دارد. برای پیش‌نویس طولانی یا داده‌های مورد نیاز پس از بستن برنامه، ذخیرهٔ پایدار و مسیر بازیابی طراحی کنید. حالت دکمه بر اساس اعتبار داده است، نه بر اساس باز یا بسته بودن صفحه‌کلید.'],
    ],
    exampleTitle: 'فرم قابل اسکرول که از صفحه‌کلید فاصله می‌گیرد',
    code: `import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.displayCutoutPadding
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier

@Composable
fun EditNoteForm(onSave: (String) -> Unit) {
    var title by rememberSaveable { mutableStateOf("") }
    Column(
        Modifier.fillMaxSize()
            .systemBarsPadding()
            .displayCutoutPadding()
            .imePadding()
            .verticalScroll(rememberScrollState()),
    ) {
        OutlinedTextField(title, { title = it }, label = { Text("عنوان یادداشت") })
        Button(enabled = title.isNotBlank(), onClick = { onSave(title.trim()) }) {
            Text("ذخیره")
        }
    }
}`,
    integration: 'این تابع را در محتوای window تمام‌صفحه قرار دهید و در Activity، enableEdgeToEdge را فعال کنید. در پیکربندی Activity، دریافت inset صفحه‌کلید را با adjustResize و نسخه‌های هدف بررسی کنید. اگر Scaffold در لایهٔ بیرونی مسئول topBar و پدینگ است، این فرم را با پدینگ مصرف‌شدهٔ والد تطبیق دهید.',
    checks: ['با عنوان خالی دکمه غیرفعال باشد. با ورود متن و باز بودن صفحه‌کلید، دکمه دیده شود یا با اسکرول قابل رسیدن باشد.', 'در حالت افقی روی دستگاه دارای بریدگی، فیلد و دکمه زیر بریدگی قرار نگیرند. همین آزمون را با بزرگ کردن اندازهٔ فونت تکرار کنید.', 'در حالت ژستی و سه‌دکمه‌ای، دو فاصلهٔ خالی جمع‌شده زیر فرم ظاهر نشود. اگر فاصلهٔ مضاعف دیدید، پدینگ Scaffold و پدینگ فرزند را ردیابی کنید.'],
  },
};
