package com.gerviz.app.core.data

import com.gerviz.app.core.i18n.Lang

/** A string that exists in both app languages. */
data class B(val en: String, val ar: String) {
    fun of(lang: Lang): String = if (lang == Lang.AR) ar else en
}

enum class Priority { LOW, MEDIUM, HIGH, CRITICAL }
enum class TaskState { QUEUED, RUNNING, WAITING, DONE, FAILED }
enum class IntegrationState { CONNECTED, AVAILABLE, DISCONNECTED, UNAVAILABLE }
enum class NotificationKind { AGENT, TASK, ERROR, SECURITY, SYSTEM }
enum class FileKind { DOCUMENT, IMAGE, CODE, ARCHIVE, DATA }
enum class MemoryKind { TEMPORARY, PERSISTENT }

data class PreviewConversation(val id: String, val title: B, val preview: B, val time: B)
data class PreviewTask(val id: String, val title: B, val agentId: String, val priority: Priority, val state: TaskState, val meta: B)
data class PreviewWorkflow(val id: String, val name: B, val trigger: B, val action: B, val active: Boolean, val runs: Int)
data class PreviewMemory(val id: String, val title: B, val category: B, val source: B, val kind: MemoryKind, val added: B)
data class PreviewFile(val id: String, val name: String, val kind: FileKind, val meta: B, val status: B)
data class PreviewNotification(val id: String, val title: B, val body: B, val kind: NotificationKind, val time: B, val unread: Boolean)
data class PreviewProject(val id: String, val name: String, val desc: B, val branch: String, val state: B, val files: Int)
data class PreviewBuild(val id: String, val label: B, val state: B, val time: B, val ok: Boolean)
data class PreviewChange(val id: String, val title: B, val summary: B, val files: Int, val risk: Priority)
data class PreviewIntegration(
    val id: String,
    val name: String,
    val category: B,
    val state: IntegrationState,
    val desc: B,
    val permissions: List<B>
)
data class PreviewDevice(val id: String, val name: String, val meta: B)
data class PreviewActivity(val time: B, val title: B, val detail: B, val ok: Boolean)
data class RepoNode(val path: String, val name: String, val dir: Boolean, val depth: Int, val note: B? = null)

/**
 * Clearly-labelled PREVIEW content for screens that have no backend connection yet.
 * Nothing here is presented as real data: every screen that shows it also shows a
 * "preview data" chip and a note naming the endpoint that will replace it.
 */
object SampleData {

    val conversations = listOf(
        PreviewConversation("c1", B("Android UI review for GERVIZ", "مراجعة واجهة أندرويد لجيرفيز"), B("PIXEL proposed a token audit for the orb screen.", "اقترح PIXEL تدقيق التوكنز في شاشة الكرة."), B("08:12", "08:12")),
        PreviewConversation("c2", B("SARUR launch checklist", "قائمة إطلاق سارور"), B("RELEASE drafted the rollback plan for the storefront.", "أعدّ RELEASE خطة الرجوع لمتجر سارور."), B("Yesterday", "أمس")),
        PreviewConversation("c3", B("Postgres index for orders table", "فهرس Postgres لجدول الطلبات"), B("INDEX suggested a composite index on (user_id, created_at).", "اقترح INDEX فهرسًا مركبًا على (user_id, created_at)."), B("Dec 18", "18 ديسمبر")),
        PreviewConversation("c4", B("Arabic RTL pass on settings", "تمرير RTL العربي على الإعدادات"), B("FLUX flagged two mirrored chevrons.", "رصد FLUX سهمين غير معكوسين."), B("Dec 17", "17 ديسمبر"))
    )

    val tasks = listOf(
        PreviewTask("t1", B("Audit the nine orb states against the design tokens", "تدقيق حالات الكرة التسع مقابل توكنز التصميم"), "AGT-05", Priority.HIGH, TaskState.RUNNING, B("PIXEL · started 08:04", "PIXEL · بدأ 08:04")),
        PreviewTask("t2", B("Write acceptance checks for the Agent Center", "كتابة فحوص قبول لمركز الوكلاء"), "AGT-16", Priority.MEDIUM, TaskState.WAITING, B("VERIFY · needs your approval", "VERIFY · يحتاج موافقتك")),
        PreviewTask("t3", B("Trace the Gradle wrapper failure", "تتبع فشل Gradle wrapper"), "AGT-17", Priority.CRITICAL, TaskState.RUNNING, B("TRACE · 2 log files open", "TRACE · ملفان مفتوحان")),
        PreviewTask("t4", B("Summarise the Fastify route map", "تلخيص خريطة مسارات Fastify"), "AGT-22", Priority.LOW, TaskState.QUEUED, B("LEXICON · queued", "LEXICON · في الانتظار")),
        PreviewTask("t5", B("Nightly dependency scan", "فحص الاعتماديات الليلي"), "AGT-13", Priority.MEDIUM, TaskState.DONE, B("SENTINEL · finished 03:10", "SENTINEL · انتهى 03:10")),
        PreviewTask("t6", B("Prepare release notes for build 0.9.4", "تحضير ملاحظات إصدار البناء 0.9.4"), "AGT-21", Priority.LOW, TaskState.FAILED, B("SCRIBE · missing changelog", "SCRIBE · سجل التغييرات ناقص"))
    )

    val workflows = listOf(
        PreviewWorkflow("w1", B("Nightly build + test", "بناء واختبار ليلي"), B("Every day 02:00", "كل يوم 02:00"), B("PIPELINE: assembleDebug → PROBE: unit tests", "PIPELINE: assembleDebug ← PROBE: اختبارات الوحدة"), true, 34),
        PreviewWorkflow("w2", B("Security scan on push", "فحص أمني عند الدفع"), B("Git push to main", "دفع Git إلى main"), B("SENTINEL: secret scan → notify", "SENTINEL: فحص الأسرار ← إشعار"), true, 118),
        PreviewWorkflow("w3", B("Weekly memory digest", "ملخص الذاكرة الأسبوعي"), B("Friday 18:00", "الجمعة 18:00"), B("LENS: summarise memory → chat", "LENS: تلخيص الذاكرة ← محادثة"), false, 6)
    )

    val memoryItems = listOf(
        PreviewMemory("m1", B("GERVIZ palette must stay copper/gold — navy and cyan are explicitly overridden", "بالِت جيرفيز يبقى نحاسي/ذهبي — الأزرق والتركوازي ملغيان صراحة"), B("Design decisions", "قرارات التصميم"), B("Chat · Dec 20", "محادثة · 20 ديسمبر"), MemoryKind.PERSISTENT, B("Dec 20", "20 ديسمبر")),
        PreviewMemory("m2", B("Backend is Fastify; base URL is configured by the user, never hardcoded", "الخلفية Fastify؛ الرابط يُدخله المستخدم ولا يُثبّت في الكود"), B("Architecture", "المعمارية"), B("Brief §7", "البريف §7"), MemoryKind.PERSISTENT, B("Dec 20", "20 ديسمبر")),
        PreviewMemory("m3", B("40 agents, two per department, no crowded directory", "40 وكيلًا، اثنان لكل قسم، بدون ازدحام"), B("Product", "المنتج"), B("Brief §5E", "البريف §5E"), MemoryKind.PERSISTENT, B("Dec 20", "20 ديسمبر")),
        PreviewMemory("m4", B("Current conversation: compiling the Android UI", "المحادثة الحالية: بناء واجهة أندرويد"), B("Temporary context", "سياق مؤقت"), B("This session", "هذه الجلسة"), MemoryKind.TEMPORARY, B("Now", "الآن")),
        PreviewMemory("m5", B("Sample project names are the user's real projects (SARUR, GERVIZ, SUPER NOVA)", "أسماء المشاريع النموذجية هي مشاريع المستخدم الحقيقية"), B("Product", "المنتج"), B("UX audit", "تدقيق التجربة"), MemoryKind.PERSISTENT, B("Dec 20", "20 ديسمبر"))
    )

    val files = listOf(
        PreviewFile("f1", "GERVIZ_Android.zip", FileKind.ARCHIVE, B("Android source · 33 KB", "كود أندرويد · 33 ك.ب"), B("Processed", "تمت المعالجة")),
        PreviewFile("f2", "DESIGN_SYSTEM.md", FileKind.DOCUMENT, B("Design tokens · 2 KB", "توكنز التصميم · 2 ك.ب"), B("Processed", "تمت المعالجة")),
        PreviewFile("f3", "API_MAPPING.md", FileKind.DOCUMENT, B("Verified endpoints · 1 KB", "نقاط النهاية المتحققة · 1 ك.ب"), B("Processed", "تمت المعالجة")),
        PreviewFile("f4", "orb_reference.png", FileKind.IMAGE, B("Visual reference · 480 KB", "مرجع بصري · 480 ك.ب"), B("Processed", "تمت المعالجة")),
        PreviewFile("f5", "build_debug.log", FileKind.DATA, B("Build output · 64 KB", "مخرجات البناء · 64 ك.ب"), B("Pending", "قيد الانتظار"))
    )

    val notifications = listOf(
        PreviewNotification("n1", B("VERIFY needs your approval", "VERIFY يحتاج موافقتك"), B("Acceptance checks for the Agent Center are ready to review.", "فحوص قبول مركز الوكلاء جاهزة للمراجعة."), NotificationKind.AGENT, B("08:20", "08:20"), true),
        PreviewNotification("n2", B("Build failed: missing Gradle wrapper", "فشل البناء: Gradle wrapper مفقود"), B("PIPELINE could not start assembleDebug.", "PIPELINE لم يستطع بدء assembleDebug."), NotificationKind.ERROR, B("08:04", "08:04"), true),
        PreviewNotification("n3", B("Security scan clean", "فحص أمني سليم"), B("SENTINEL found no secrets in the last push.", "SENTINEL لم يجد أسرارًا في آخر دفعة."), NotificationKind.SECURITY, B("03:12", "03:12"), false),
        PreviewNotification("n4", B("Nightly build passed", "البناء الليلي نجح"), B("34th consecutive green run.", "التشغيل الأخضر الرابع والثلاثون على التوالي."), NotificationKind.TASK, B("02:41", "02:41"), false),
        PreviewNotification("n5", B("App update available", "تحديث التطبيق متاح"), B("This screen will use the backend system feed when connected.", "هذه الشاشة ستستخدم تغذية النظام من الخلفية عند الاتصال."), NotificationKind.SYSTEM, B("Dec 19", "19 ديسمبر"), false)
    )

    val projects = listOf(
        PreviewProject("p1", "GERVIZ / JRVEIS", B("AI operating environment — Android front-end", "بيئة تشغيل ذكاء اصطناعي — واجهة أندرويد"), "main", B("Active", "نشط"), 41),
        PreviewProject("p2", "SARUR", B("Freelance marketplace — web", "سوق عمل حر — ويب"), "main", B("Live", "مباشر"), 96),
        PreviewProject("p3", "SUPER NOVA", B("Luxury perfume storefront", "متجر عطور فاخر"), "main", B("Live", "مباشر"), 54)
    )

    val repoTree = listOf(
        RepoNode("app", "app", true, 0),
        RepoNode("app/src", "src", true, 1),
        RepoNode("app/src/main", "main", true, 2),
        RepoNode("app/src/main/java", "java", true, 3),
        RepoNode("app/src/main/java/com/gerviz/app", "app", true, 4),
        RepoNode("app/src/main/java/com/gerviz/app/ui", "ui", true, 5),
        RepoNode("app/src/main/java/com/gerviz/app/ui/screens", "screens", true, 6),
        RepoNode("app/src/main/java/com/gerviz/app/ui/screens/AgentCenter.kt", "AgentCenter.kt", false, 7, B("Agent Center UI", "واجهة مركز الوكلاء")),
        RepoNode("app/src/main/java/com/gerviz/app/ui/screens/DevWorkspace.kt", "DevWorkspace.kt", false, 7, B("Development workspace UI", "واجهة مساحة التطوير")),
        RepoNode("app/src/main/java/com/gerviz/app/core", "core", true, 5),
        RepoNode("app/src/main/java/com/gerviz/app/core/designsystem", "designsystem", true, 6),
        RepoNode("app/src/main/java/com/gerviz/app/core/designsystem/Orb.kt", "Orb.kt", false, 7, B("Orb, nine states", "الكرة، تسع حالات")),
        RepoNode("app/src/main/res", "res", true, 2),
        RepoNode("app/src/main/res/values-ar", "values-ar", true, 3, B("Arabic strings", "نصوص عربية")),
        RepoNode("app/build.gradle.kts", "build.gradle.kts", false, 1)
    )

    val codeSample = listOf(
        "@Composable",
        "fun AgentCenterScreen(",
        "    container: AppContainer,",
        "    onOpenAgent: (String) -> Unit",
        ") {",
        "    val agents = AgentCatalog.agents",
        "    LazyColumn {",
        "        items(agents) { agent ->",
        "            AgentRow(agent, onClick = { onOpenAgent(agent.id) })",
        "        }",
        "    }",
        "}"
    )

    val terminalSample = listOf(
        "$ ./gradlew :app:assembleDebug",
        "> Task :app:preBuild UP-TO-DATE",
        "> Task :app:compileDebugKotlin",
        "w: unused variable 'scope'",
        "> Task :app:packageDebug",
        "BUILD SUCCESSFUL in 2m 14s",
        "",
        "$ echo $?",
        "0"
    )

    val buildHistory = listOf(
        PreviewBuild("b1", B("assembleDebug", "assembleDebug"), B("Success", "نجح"), B("2m 14s · today 08:31", "2د 14ث · اليوم 08:31"), true),
        PreviewBuild("b2", B("assembleDebug", "assembleDebug"), B("Failed — wrapper jar missing", "فشل — ملف wrapper مفقود"), B("0m 08s · today 08:04", "0د 08ث · اليوم 08:04"), false),
        PreviewBuild("b3", B("unit tests", "اختبارات الوحدة"), B("Success", "نجح"), B("0m 41s · today 02:41", "0د 41ث · اليوم 02:41"), true)
    )

    val pendingChanges = listOf(
        PreviewChange("ch1", B("Agent Center: group 40 agents by department", "مركز الوكلاء: تجميع 40 وكيلًا حسب القسم"), B("Adds AgentCenter.kt and department grouping; no backend contract change.", "يضيف AgentCenter.kt وتجميع الأقسام؛ بدون تغيير في عقد الخلفية."), 3, Priority.MEDIUM),
        PreviewChange("ch2", B("Orb: distinct motion per state", "الكرة: حركة مميزة لكل حالة"), B("Touches Orb.kt only; animation parameters, no API surface.", "يلمس Orb.kt فقط؛ معاملات حركة بدون تغيير في الـAPI."), 1, Priority.LOW),
        PreviewChange("ch3", B("Settings: backend URL + API keys", "الإعدادات: رابط الخلفية ومفاتيح الـAPI"), B("Adds encrypted storage paths; review before deploy.", "يضيف مسارات تخزين مشفّرة؛ راجعها قبل النشر."), 2, Priority.HIGH)
    )

    val integrations = listOf(
        PreviewIntegration("i1", "GitHub", B("Developer tools", "أدوات المطورين"), IntegrationState.CONNECTED, B("Repository access for the dev workspace.", "وصول المستودعات لمساحة التطوير."), listOf(B("Read repositories", "قراءة المستودعات"), B("Open pull requests", "فتح طلبات دمج"))),
        PreviewIntegration("i2", "Google Drive", B("Cloud storage", "تخزين سحابي"), IntegrationState.CONNECTED, B("Save builds and design docs.", "حفظ البنّاءات وملفات التصميم."), listOf(B("Read files", "قراءة الملفات"), B("Upload files", "رفع الملفات"))),
        PreviewIntegration("i3", "Gmail", B("Email", "البريد"), IntegrationState.AVAILABLE, B("Send and read mail through your account.", "إرسال وقراءة البريد من حسابك."), listOf(B("Read mail", "قراءة البريد"), B("Send mail", "إرسال البريد"))),
        PreviewIntegration("i4", "Google Calendar", B("Calendar", "التقويم"), IntegrationState.AVAILABLE, B("Schedule tasks and reminders.", "جدولة المهام والتذكيرات."), listOf(B("Read events", "قراءة الأحداث"), B("Create events", "إنشاء أحداث"))),
        PreviewIntegration("i5", "Vercel", B("Deployment", "النشر"), IntegrationState.DISCONNECTED, B("Deploy status and logs.", "حالة النشر والسجلات."), listOf(B("Read deployments", "قراءة عمليات النشر"))),
        PreviewIntegration("i6", "Neon Postgres", B("Database", "قاعدة بيانات"), IntegrationState.DISCONNECTED, B("Schema and query access.", "وصول المخطط والاستعلامات."), listOf(B("Read schema", "قراءة المخطط"))),
        PreviewIntegration("i7", "OpenAI", B("External AI provider", "مزوّد ذكاء خارجي"), IntegrationState.AVAILABLE, B("Model provider for agent runs.", "مزوّد نماذج لتشغيل الوكلاء."), listOf(B("Send prompts", "إرسال الطلبات"))),
        PreviewIntegration("i8", "Anthropic", B("External AI provider", "مزوّد ذكاء خارجي"), IntegrationState.AVAILABLE, B("Model provider for agent runs.", "مزوّد نماذج لتشغيل الوكلاء."), listOf(B("Send prompts", "إرسال الطلبات"))),
        PreviewIntegration("i9", "Figma", B("Design", "التصميم"), IntegrationState.UNAVAILABLE, B("Requires a backend connector that is not built yet.", "يحتاج موصّلًا في الخلفية لم يُبنَ بعد."), emptyList()),
        PreviewIntegration("i10", "Paymob", B("Payments", "المدفوعات"), IntegrationState.UNAVAILABLE, B("No payment connector in the verified API map.", "لا يوجد موصّل دفع في خريطة الـAPI المتحققة."), emptyList())
    )

    val devices = listOf(
        PreviewDevice("d1", "This Android phone", B("Active now · session token stored encrypted", "نشط الآن · رمز الجلسة مشفّر")),
        PreviewDevice("d2", "Android tablet", B("Last seen 3 days ago", "آخر ظهور قبل 3 أيام")),
        PreviewDevice("d3", "Web browser", B("Last seen Dec 14", "آخر ظهور 14 ديسمبر"))
    )

    val activity = listOf(
        PreviewActivity(B("08:20", "08:20"), B("VERIFY submitted acceptance checks", "VERIFY سلّم فحوص القبول"), B("Agent Center · awaiting review", "مركز الوكلاء · في انتظار المراجعة"), true),
        PreviewActivity(B("08:04", "08:04"), B("PIPELINE started assembleDebug", "PIPELINE بدأ assembleDebug"), B("Build failed: wrapper jar missing", "فشل البناء: ملف wrapper مفقود"), false),
        PreviewActivity(B("03:12", "03:12"), B("SENTINEL completed a secret scan", "SENTINEL أكمل فحص الأسرار"), B("0 findings", "0 نتائج"), true),
        PreviewActivity(B("02:41", "02:41"), B("Nightly build passed", "البناء الليلي نجح"), B("34th consecutive green run", "التشغيل الأخضر الرابع والثلاثون"), true)
    )
}
