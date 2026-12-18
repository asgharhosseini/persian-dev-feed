export const androidLessons = [
  {
    slug: 'biometric-compose', label: 'AndroidX Biometric 1.4 · پایدار',
    title: 'قفل‌گشایی یادداشت با Biometric Compose',
    intro: 'در یک اپ یادداشت، باز کردن محتوای خصوصی را به احراز هویت سیستم وصل می‌کنیم و مسیر موفقیت و لغو را جدا مدیریت می‌کنیم.',
    concept: 'کتابخانهٔ Biometric Compose در نسخهٔ پایدار ۱٫۴ یک لانچر سازگار با Compose برای نمایش پنجرهٔ احراز هویت دارد. سیستم بررسی اثر انگشت، چهره یا رمز دستگاه را انجام می‌دهد و نتیجهٔ نهایی را به صفحهٔ ما می‌دهد. علاوه بر بیومتریک، می‌توان رمز یا الگوی قفل دستگاه را به‌عنوان مسیر جایگزین درخواست کرد.',
    setup: 'در ماژول app وابستگی androidx.biometric:biometric-compose:1.4.0 و Material 3 را اضافه کنید. مجوز android.permission.USE_BIOMETRIC را در AndroidManifest.xml بررسی کنید. قطعهٔ زیر را در یک صفحهٔ Compose فراخوانی کنید.',
    language: 'Kotlin',
    code: `import androidx.biometric.AuthenticationRequest
import androidx.biometric.AuthenticationRequest.Companion.biometricRequest
import androidx.biometric.AuthenticationResult
import androidx.biometric.compose.rememberAuthenticationLauncher
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable

@Composable
fun UnlockNoteButton(onUnlock: () -> Unit, onDenied: () -> Unit) {
    val launcher = rememberAuthenticationLauncher { result ->
        if (result is AuthenticationResult.Success) onUnlock() else onDenied()
    }
    Button(onClick = {
        launcher.launch(
            biometricRequest(
                "باز کردن یادداشت خصوصی",
                AuthenticationRequest.Biometric.Fallback.DeviceCredential,
            ) { setSubtitle("برای نمایش یادداشت هویت خود را تأیید کنید") }
        )
    }) { Text("باز کردن یادداشت") }
}`,
    steps: ['هنگام لمس دکمه، لانچر درخواست نمایش پنجرهٔ سیستم را می‌فرستد.', 'محتوا را فقط از مسیر onUnlock نمایش دهید. لغو، خطا یا نداشتن امکان احراز هویت باید صفحه را قفل نگه دارد.', 'برای دادهٔ حساس، سیاست قفل مجدد و در صورت نیاز حفاظت کلید با Android Keystore را جداگانه طراحی کنید. این نمونه دروازهٔ نمایش یک صفحه است.'],
    exercise: 'روی دستگاه دارای رمز و دستگاه بدون بیومتریک ثبت‌شده، موفقیت، لغو و چرخاندن صفحه هنگام نمایش پنجره را آزمایش کنید. پس از لغو باید همان صفحهٔ قفل را ببینید.',
    sources: [['یادداشت انتشار Biometric 1.4', 'https://developer.android.com/jetpack/androidx/releases/biometric'], ['مرجع لانچر Compose', 'https://developer.android.com/reference/kotlin/androidx/biometric/compose/rememberAuthenticationLauncher.composable']],
  },
  {
    slug: 'android-18-beta', label: 'Android 18 Beta 2 · پیش‌نمایش',
    title: 'آزمون سازگاری پروژه با Android 18 Beta',
    intro: 'با نسخهٔ فعلی اپ روی شبیه‌ساز Android 18 بررسی می‌کنیم کدام تغییرها حتی پیش از بالا بردن targetSdk روی کاربران اثر می‌گذارند.',
    concept: 'Android 18 با API 38 در مرحلهٔ بتاست. گوگل در بتای دوم، منتشرشده در ۱۷ دسامبر ۲۰۲۶، از رفع چند مشکل نمایش صفحه‌کلید و پاسخ مستقیم به اعلان‌ها خبر داد. از تغییرهای معرفی‌شده در این چرخه، MessageQueue بدون قفل و محدودیت نرم حافظه برای بعضی نقش‌های پس‌زمینه است. محدودیت حافظه مرحله‌ای و وابسته به دستگاه و نقش فرایند است.',
    setup: 'در Android Studio یک AVD با تصویر Android 18 Beta 2 بسازید. دستورها مربوط به یک APK دیباگ و شناسهٔ پکیج نمونه‌اند. نام پکیج و APK پروژه را جایگزین کنید.',
    language: 'ADB',
    code: `adb shell getprop ro.build.version.sdk
adb install -r app-debug.apk
adb shell dumpsys meminfo com.example.notes
adb shell am memory-limiter status`,
    steps: ['با APK فعلی و targetSdk قبلی شروع کنید. مسیرهای راه‌اندازی، همگام‌سازی و بازگشت از پس‌زمینه را بازآزمایی کنید تا تغییرهای زمان اجرا معلوم شوند.', 'همان مسیرها را روی نسخهٔ پایدار اندروید با دادهٔ آزمایشی یکسان اجرا کنید. خروجی meminfo یک مشاهدهٔ لحظه‌ای است و برای نتیجه‌گیری چند بار اندازه بگیرید.', 'بالا بردن targetSdk به ۳۸ را در شاخهٔ آزمایشی جداگانه انجام دهید و تغییرهای مشروط به targetSdk را با تغییرهای عمومی جداگانه ثبت کنید.'],
    exercise: 'برای یک اپ گفتگو که پاسخ مستقیم به اعلان دارد، هم هنگام پخش رسانه و هم بدون پخش، متن چندخطی وارد کنید. در Android 18 Beta 2 بررسی کنید کادر پاسخ و دکمهٔ ارسال هم‌زمان در دسترس باشند. نتیجه را با نسخهٔ پایدار و در صورت دسترسی با بتای اول مقایسه کنید.',
    sources: [['یادداشت انتشار Android 18 Beta 2', 'https://developer.android.com/about/versions/18/release-notes'], ['تغییرهای رفتار و سازگاری', 'https://developer.android.com/about/versions/18/features-and-changes']],
  },
  {
    slug: 'appstate-transform', label: 'Jetpack AppState · آلفا',
    title: 'محاسبهٔ وضعیت مشتق‌شده با AppState Transform',
    intro: 'تعداد کارهای انجام‌شده را برای نشانِ داشبورد و کارت گزارش از یک وضعیت مشترک حساب می‌کنیم.',
    concept: 'AppState، مدل واکنشی Compose State را بیرون از UI هم قابل استفاده می‌کند. Transform یک بلوک محاسباتی بدون خروجی نمایشی دارد و خواندنِ State در آن را دنبال می‌کند. StateStore کتابخانهٔ جداگانه‌ای برای اشتراک وضعیت نوع‌دار است. AppState فعلاً آلفاست و APIهایش ممکن است تغییر کنند.',
    setup: 'در شاخهٔ آزمایشی، وابستگی androidx.appstate.transform:transform را از Google Maven با نسخهٔ سازگار انتخاب کنید. در نمونهٔ زیر scope را از ViewModel و completedFlags را از وضعیت واکنشی وظایف بگیرید.',
    language: 'Kotlin',
    code: `import androidx.appstate.transform.transform
import androidx.compose.runtime.State
import kotlinx.coroutines.CoroutineScope

fun completedCount(
    completedFlags: State<List<Boolean>>,
    scope: CoroutineScope,
): State<Int> = transform(initialValue = 0, scope = scope) {
    completedFlags.value.count { it }
}`,
    steps: ['مقدار اولیه صفر است. محاسبه در scope داده‌شده آغاز می‌شود و با تغییر State ورودی، دوباره انجام می‌شود.', 'ViewModel فقط یک State خواندنی به دو مصرف‌کننده می‌دهد. هر دو صفحه منطق یکسانی برای شمارش دارند.', 'برای تغییر فهرست، یک مقدار تازه در State بگذارید یا از مجموعهٔ واکنشی مناسب استفاده کنید. تغییر دادن یک فهرست MutableList معمولی درجا لزوماً به معنی انتشار وضعیت جدید نیست.'],
    exercise: 'یک مورد ناتمام اضافه کنید و بعد آن را کامل کنید. عدد نشان باید فقط در مرحلهٔ دوم بالا برود. رفتار بستن ViewModel و مقدار اولیه را هم بررسی کنید.',
    sources: [['راهنمای Transform', 'https://developer.android.com/topic/libraries/architecture/appstate/transform'], ['یادداشت انتشار Transform', 'https://developer.android.com/jetpack/androidx/releases/appstate-transform']],
  },
  {
    slug: 'compose-flexbox', label: 'Compose 1.13 · پایدار',
    title: 'چیپ‌های منعطف با FlexBox در Jetpack Compose',
    intro: 'فیلترهای یک خبرخوان اندرویدی را طوری می‌چینیم که در عرض کم بشکنند و در پنجرهٔ عریض از فضای موجود استفاده کنند.',
    concept: 'FlexBox در چرخهٔ نوامبر ۲۰۲۶ از حالت آزمایشی خارج شد. برای گروه کوچکی از عناصر مانند چیپ‌ها، محور اصلی و نحوهٔ شکستن خط را تنظیم می‌کنید. Grid برای ساختارهای دوبعدی مناسب است و LazyVerticalGrid برای فهرست بزرگی که باید آیتم‌ها را در اسکرول به‌صورت تنبل بسازد کاربرد دارد.',
    setup: 'ماژول androidx.compose.foundation:foundation-layout را با Compose BOM هماهنگ کنید. برای این نمونه از Compose Foundation 1.13 و Material 3 استفاده کنید.',
    language: 'Kotlin',
    code: `import androidx.compose.foundation.layout.FlexBox
import androidx.compose.foundation.layout.FlexBoxConfig
import androidx.compose.foundation.layout.FlexDirection
import androidx.compose.foundation.layout.FlexWrap
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

@Composable
fun TopicFilters(topics: List<String>, selected: String?, onSelect: (String) -> Unit) {
    FlexBox(
        modifier = Modifier.fillMaxWidth(),
        config = FlexBoxConfig {
            direction(FlexDirection.Row)
            wrap(FlexWrap.Wrap)
        },
    ) {
        topics.forEach { topic ->
            FilterChip(selected = topic == selected, onClick = { onSelect(topic) },
                label = { Text(topic) })
        }
    }
}`,
    steps: ['صفحهٔ والد مقدار selected را مالک است و انتخاب‌های کاربر را از onSelect دریافت می‌کند. بنابراین تغییر چیدمان انتخاب را از بین نمی‌برد.', 'FlexBox تا جایی که جا دارد چیپ‌ها را در یک ردیف می‌چیند. Wrap باعث می‌شود مورد بعدی در صورت کمبود عرض به خط بعد برود.', 'جهت RTL، بزرگ‌نمایی فونت و متن بلند را آزمایش کنید تا مطمئن شوید تراکم و شکل چیپ‌ها قابل خواندن است.'],
    exercise: 'پیش‌نمایش را در عرض ۳۶۰ و ۸۴۰ dp اجرا کنید. عنوان طولانی اضافه کنید، یک مورد را انتخاب کنید و عرض پنجره را تغییر دهید. مورد انتخاب‌شده باید حفظ شود.',
    sources: [['انتشار نوامبر Compose', 'https://developer.android.com/blog/posts/jetpack-compose-november-2026-release'], ['مرجع FlexBox', 'https://developer.android.com/reference/kotlin/androidx/compose/foundation/layout/FlexBox.composable']],
  },
  {
    slug: 'navigation-3', label: 'Navigation 3 · پایدار',
    title: 'مسیرهای نوع‌دار و Back Stack با Navigation 3',
    intro: 'کاربر از فهرست خبرها وارد یک مقاله می‌شود. پشتهٔ مسیرها را در خود برنامه نگه می‌داریم و فقط شناسهٔ مقاله را جابه‌جا می‌کنیم.',
    concept: 'در Navigation 3، back stack مدل قابل مشاهدهٔ مسیرهای شماست. با افزودن یک NavKey مقصد باز می‌شود و با برداشتن آن به مقصد قبلی می‌رسید. NavDisplay کلیدها را با entryProvider به محتوا تبدیل می‌کند. این الگو برای نگه داشتن رفتار بازگشت و گسترش ناوبری به چند پنل زمینهٔ مشترک می‌سازد.',
    setup: 'در ماژول اندروید، navigation3-runtime و navigation3-ui را همراه افزونهٔ Kotlin Serialization تنظیم کنید. NewsNavigation را از setContent یک Activity فراخوانی کنید.',
    language: 'Kotlin',
    code: `import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.ui.NavDisplay
import kotlinx.serialization.Serializable

@Serializable private data object NewsList : NavKey
@Serializable private data class NewsArticle(val id: Long) : NavKey

@Composable
fun NewsNavigation() {
    val pages = rememberNavBackStack(NewsList)
    NavDisplay(
        backStack = pages,
        onBack = { if (pages.size > 1) pages.removeLastOrNull() },
        entryProvider = entryProvider {
            entry<NewsList> {
                Button(onClick = { pages.add(NewsArticle(42)) }) { Text("خبر نمونه") }
            }
            entry<NewsArticle> { route -> Text("Article #" + route.id) }
        },
    )
}`,
    steps: ['پشته با NewsList شروع می‌شود و کلید مقصد دوم یک شناسهٔ ساده دارد. در پروژهٔ واقعی، جزئیات را با آن شناسه از Repository بخوانید.', 'برای بازیابی پشته، همهٔ کلیدهای مسیر نمونه قابل سریال‌سازی‌اند. وضعیت ناوبری، وضعیت موقت رابط و دادهٔ پایدار سه مسئولیت جدا در پروژه دارند.', 'با حذف آخرین مقصد فقط صفحهٔ جزئیات بسته می‌شود. ژست بازگشت را جدا از دکمه‌های داخل صفحه تست کنید.'],
    exercise: 'دکمهٔ دیگری برای شناسهٔ ۴۳ اضافه کنید. به آن مقصد بروید، صفحه را بچرخانید و سپس Back بزنید. باید همان مقصد حفظ شود و بازگشت فهرست را نشان دهد.',
    sources: [['راهنمای Navigation 3', 'https://developer.android.com/guide/navigation/navigation-3'], ['نمونهٔ رسمی entryProvider', 'https://developer.android.com/guide/navigation/navigation-3/recipes/basicdsl']],
  },
  {
    slug: 'adaptive-list-detail', label: 'Material 3 Adaptive',
    title: 'نمای فهرست و جزئیات برای موبایل و تبلت',
    intro: 'یک فهرست وظایف روی موبایل بین فهرست و جزئیات جابه‌جا می‌شود و روی پنجرهٔ عریض هر دو را کنار هم نشان می‌دهد.',
    concept: 'رابط تطبیقی بر اساس فضای پنجره تصمیم می‌گیرد. یک تبلت در حالت چندپنجره‌ای هم ممکن است عرض کمی داشته باشد. ListDetailSceneStrategy در Navigation 3 از metadata مقصدها تشخیص می‌دهد که کدام ورودی نقش فهرست و کدام نقش جزئیات دارد.',
    setup: 'این قطعه را در تابع NewsNavigation درس قبل و در کنار همان کلیدهای مسیر جایگزین کنید. وابستگی androidx.compose.material3.adaptive:adaptive-navigation3 را اضافه کنید. importهای ListDetailSceneStrategy و rememberListDetailSceneStrategy از بستهٔ androidx.compose.material3.adaptive.navigation3 هستند. اگر نسخهٔ انتخابی نیاز داشت، ExperimentalMaterial3AdaptiveApi را فقط در همین تابع opt-in کنید.',
    language: 'Kotlin',
    code: `val pages = rememberNavBackStack(NewsList)
val layout = rememberListDetailSceneStrategy<NavKey>()
NavDisplay(
    backStack = pages,
    onBack = { if (pages.size > 1) pages.removeLastOrNull() },
    sceneStrategies = listOf(layout),
    entryProvider = entryProvider {
        entry<NewsList>(metadata = ListDetailSceneStrategy.listPane()) {
            Button(onClick = { pages.add(NewsArticle(11)) }) { Text("وظیفهٔ ۱۱") }
        }
        entry<NewsArticle>(metadata = ListDetailSceneStrategy.detailPane()) { route ->
            Text("Task #" + route.id)
        }
    },
)`,
    steps: ['اختصاص نقش را در entryProvider انجام دهید تا همان مقصدهای نوع‌دار در هر دو اندازه استفاده شوند.', 'باز شدن جزئیات فقط یک عمل ناوبری است. راهبرد Scene نحوهٔ نمایش آن را با توجه به فضای واقعی پنجره تعیین می‌کند.', 'شناسهٔ انتخاب‌شده در back stack می‌ماند. برای پیش‌نویس جزئیات یا موقعیت اسکرول، صاحب حالت و سیاست ذخیره را متناسب با صفحه تعیین کنید.'],
    exercise: 'در شبیه‌ساز تاشو یا تبلت، آیتم را باز کنید و پنجره را باریک و پهن کنید. همان شناسه باید نمایش داده شود و Back از جزئیات به فهرست برگردد.',
    sources: [['نمونهٔ رسمی Material List-Detail', 'https://developer.android.com/guide/navigation/navigation-3/recipes/material-listdetail'], ['راهنمای طراحی تطبیقی اندروید', 'https://developer.android.com/develop/adaptive-apps']],
  },
  {
    slug: 'lifecycle-stateflow', label: 'معماری و چرخهٔ عمر',
    title: 'مدیریت وضعیت صفحه با ViewModel و StateFlow',
    intro: 'یک فهرست وظایف می‌سازیم که نمایش آن تابع وضعیت ViewModel است و UI فقط رویدادهای کاربر را ارسال می‌کند.',
    concept: 'StateFlow آخرین وضعیت قابل مشاهدهٔ صفحه را نگه می‌دارد. ViewModel مالک تغییرهای وضعیت است. Compose با collectAsStateWithLifecycle وضعیت را هنگام فعال بودن صفحه می‌خواند. ViewModel معمولاً با تغییر پیکربندی باقی می‌ماند. برای بازیابی پس از مرگ فرایند، بسته به نوع داده از SavedStateHandle یا ذخیرهٔ پایدار مثل Room استفاده کنید.',
    setup: 'در پروژهٔ Compose، lifecycle-viewmodel و lifecycle-runtime-compose را به نسخه‌های سازگار اضافه کنید. ViewModel را در سطح مقصد با viewModel() دریافت کنید و به TasksScreen بدهید.',
    language: 'Kotlin',
    code: `import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

class TasksViewModel : ViewModel() {
    private val _tasks = MutableStateFlow(listOf("Review the design"))
    val tasks = _tasks.asStateFlow()

    fun addTask() = _tasks.update { it + "Write a test" }
}

@Composable
fun TasksScreen(viewModel: TasksViewModel) {
    val tasks by viewModel.tasks.collectAsStateWithLifecycle()
    Column {
        tasks.forEach { Text(it) }
        Button(onClick = viewModel::addTask) { Text("افزودن وظیفه") }
    }
}`,
    steps: ['متغیر قابل تغییر را در ViewModel خصوصی نگه دارید. UI فقط نسخهٔ خواندنی آن را می‌بیند.', 'با فشردن دکمه، addTask یک فهرست تازه می‌سازد. جریان آن را منتشر می‌کند و Compose بخش‌هایی را که به مقدار وابسته‌اند دوباره می‌سازد.', 'برای پروژهٔ واقعی، حالت‌های Loading، Empty، Success و Error را مدل کنید. دادهٔ پایدار را در Repository مدیریت کنید تا شروع دوبارهٔ فرایند داده را از بین نبرد.'],
    exercise: 'یک وظیفه اضافه کنید و صفحه را بچرخانید. سپس سناریوی مرگ فرایند را جدا آزمایش کنید و برای داده‌ای که باید باقی بماند، Room یا SavedStateHandle را پیاده کنید.',
    sources: [['StateFlow در اندروید', 'https://developer.android.com/kotlin/flow/stateflow-and-sharedflow'], ['جمع‌آوری جریان با رعایت چرخهٔ عمر', 'https://developer.android.com/topic/libraries/architecture/coroutines']],
  },
  {
    slug: 'edge-to-edge', label: 'چیدمان سیستمی اندروید',
    title: 'Edge-to-edge و جلوگیری از هم‌پوشانی با نوار سیستم',
    intro: 'پس‌زمینهٔ صفحه تا لبه‌ها رسم می‌شود، اما محتوای قابل لمس را از نوار وضعیت، بریدگی نمایشگر و صفحه‌کلید دور نگه می‌داریم.',
    concept: 'Insets فاصلهٔ ناحیه‌هایی را توصیف می‌کند که سیستم اشغال کرده است. روی Android 15 و بالاتر، هدف‌گذاری API 35 یا جدیدتر رفتار edge-to-edge را فعال می‌کند. در Compose، می‌توان پس‌زمینهٔ تمام‌صفحه داشت و در عین حال فقط به لایهٔ محتوای تعاملی safeDrawingPadding داد.',
    setup: 'در Activity از androidx.activity.enableEdgeToEdge و وابستگی activity-compose استفاده کنید. در UI باید یک لایه مسئول اعمال insets باشد. اگر Scaffold از قبل padding محتوا می‌دهد، همان padding را در بدنه مصرف کنید.',
    language: 'Kotlin',
    code: `import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color

@Composable
fun NotesLanding(onOpen: () -> Unit) {
    Box(Modifier.fillMaxSize().background(Color(0xFFE7F2ED))) {
        Box(Modifier.fillMaxSize().safeDrawingPadding()) {
            Button(onClick = onOpen, modifier = Modifier.align(Alignment.BottomCenter)) {
                Text("نمایش یادداشت‌ها")
            }
        }
    }
}`,
    steps: ['Box بیرونی پس‌زمینه را تا اندازهٔ پنجره رسم می‌کند. Box داخلی ناحیهٔ امن را برای کنترل‌ها در نظر می‌گیرد.', 'اگر همین صفحه TextField دارد، رفتار صفحه‌کلید و ناحیهٔ اسکرول را با WindowInsets.ime و APIهای مدیریت insets بررسی کنید.', 'پدینگ ثابت بر اساس ارتفاع یک گوشی اثر بریدگی نمایشگر، حالت افقی یا ناوبری سه‌دکمه‌ای را پوشش نمی‌دهد.'],
    exercise: 'نمونه را با ناوبری ژستی و سه‌دکمه‌ای اجرا کنید. دکمه باید قابل لمس بماند و پس‌زمینه باید تا لبه‌ها ادامه داشته باشد.',
    sources: [['درک Window Insets در Compose', 'https://developer.android.com/develop/ui/compose/system/insets'], ['پیاده‌سازی Window Insets', 'https://developer.android.com/develop/ui/compose/system/insets-ui']],
  },
];

export function getAndroidLesson(slug) {
  return androidLessons.find((lesson) => lesson.slug === slug);
}

export function relatedAndroidLesson(text) {
  const matches = [
    [/biometric/i, 'biometric-compose'], [/android\s+18/i, 'android-18-beta'],
    [/appstate/i, 'appstate-transform'], [/flexbox|compose.*\b1\.13\b/i, 'compose-flexbox'],
    [/navigation\s*3|navdisplay/i, 'navigation-3'], [/adaptive|list.detail|foldable/i, 'adaptive-list-detail'],
    [/edge.to.edge|insets/i, 'edge-to-edge'], [/stateflow|viewmodel|lifecycle/i, 'lifecycle-stateflow'],
  ];
  return getAndroidLesson(matches.find(([pattern]) => pattern.test(text))?.[1]);
}
