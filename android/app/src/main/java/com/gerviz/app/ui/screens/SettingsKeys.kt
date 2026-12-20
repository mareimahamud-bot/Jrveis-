package com.gerviz.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Accessibility
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Devices
import androidx.compose.material.icons.filled.Help
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Language
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PhoneAndroid
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.VpnKey
import androidx.compose.material.icons.filled.WorkspacePremium
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.data.SampleData
import com.gerviz.app.core.designsystem.ConfirmDialog
import com.gerviz.app.core.designsystem.GervizButton
import com.gerviz.app.core.designsystem.GervizCard
import com.gerviz.app.core.designsystem.GervizColors
import com.gerviz.app.core.designsystem.GervizOutlinedButton
import com.gerviz.app.core.designsystem.GervizRadius
import com.gerviz.app.core.designsystem.GervizSpacing
import com.gerviz.app.core.designsystem.GervizTextField
import com.gerviz.app.core.designsystem.GervizTopBar
import com.gerviz.app.core.designsystem.InfoRow
import com.gerviz.app.core.designsystem.ModuleTile
import com.gerviz.app.core.designsystem.NotConnectedNote
import com.gerviz.app.core.designsystem.PreviewChip
import com.gerviz.app.core.designsystem.SectionHeader
import com.gerviz.app.core.designsystem.StatusPill
import com.gerviz.app.core.designsystem.ToggleRow
import com.gerviz.app.core.i18n.Lang
import com.gerviz.app.core.i18n.LocalLang
import com.gerviz.app.core.i18n.tr
import com.gerviz.app.ui.navigation.Routes
import kotlinx.coroutines.launch

@Composable
fun SettingsScreen(container: AppContainer, nav: (String) -> Unit) {
    val lang = LocalLang.current
    LazyColumn(
        Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary),
        contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        item {
            Text(tr("Profile & settings", "الملف والإعدادات"),
                style = MaterialTheme.typography.headlineMedium, color = GervizColors.TextPrimary)
            Text(
                tr("Everything that shapes how GERVIZ behaves on this device.",
                    "كل ما يحدد سلوك جيرفيز على هذا الجهاز."),
                style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary,
                modifier = Modifier.padding(bottom = 10.dp)
            )
        }
        item {
            GervizCard(Modifier.fillMaxWidth()) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(46.dp).clip(RoundedCornerShape(14.dp)).background(GervizColors.SurfaceElevated),
                        contentAlignment = Alignment.Center) {
                        Icon(Icons.Filled.Person, contentDescription = null, tint = GervizColors.GoldAccent)
                    }
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(container.displayName.ifBlank { tr("Your profile", "ملفك") },
                            style = MaterialTheme.typography.titleMedium, color = GervizColors.TextPrimary)
                        Text(
                            if (container.isSignedIn) tr("Signed in", "مسجّل الدخول") else tr("Not signed in", "غير مسجّل"),
                            style = MaterialTheme.typography.bodySmall,
                            color = if (container.isSignedIn) GervizColors.Success else GervizColors.Warning
                        )
                    }
                    StatusPill(
                        if (container.isBackendConfigured) tr("Backend set", "الخلفية مضبوطة") else tr("No backend", "بدون خلفية"),
                        if (container.isBackendConfigured) GervizColors.Success else GervizColors.TextMuted
                    )
                }
            }
        }
        item {
            GervizCard(Modifier.fillMaxWidth()) {
                ModuleTile(Icons.Filled.AccountCircle, tr("Account", "الحساب"),
                    tr("Name, session, sign out", "الاسم، الجلسة، الخروج")) { nav(Routes.SETTINGS_ACCOUNT) }
                ModuleTile(Icons.Filled.Settings, tr("Backend connection", "اتصال الخلفية"),
                    if (container.isBackendConfigured) container.secureStore.baseUrl
                    else tr("Not configured", "غير مضبوط")) { nav(Routes.SETTINGS_BACKEND) }
                ModuleTile(Icons.Filled.Language, tr("Language", "اللغة"),
                    if (lang == Lang.AR) "العربية · RTL" else "English · LTR") { nav(Routes.SETTINGS_LANGUAGE) }
                ModuleTile(Icons.Filled.Mic, tr("Voice preferences", "تفضيلات الصوت"),
                    tr("Speaking, wake phrase, voice language", "التحدث، عبارة التنبيه، لغة الصوت")) { nav(Routes.SETTINGS_VOICE) }
                ModuleTile(Icons.Filled.AutoAwesome, tr("AI models & providers", "النماذج والمزوّدون"),
                    tr("Choose the model GERVIZ runs on", "اختر النموذج الذي يعمل عليه جيرفيز")) { nav(Routes.SETTINGS_MODELS) }
            }
        }
        item {
            GervizCard(Modifier.fillMaxWidth()) {
                ModuleTile(Icons.Filled.Lock, tr("Privacy", "الخصوصية"),
                    tr("Memory, retention, data controls", "الذاكرة، الاحتفاظ، التحكم في البيانات")) { nav(Routes.SETTINGS_PRIVACY) }
                ModuleTile(Icons.Filled.PhoneAndroid, tr("Permissions & phone control","الأذونات والتحكم في الهاتف"), tr("Accessibility, approvals, device actions","إمكانية الوصول والموافقات وإجراءات الهاتف")) { nav(Routes.PERMISSIONS) }
                ModuleTile(Icons.Filled.Security, tr("Security", "الأمان"),
                    tr("Session, app lock, permissions", "الجلسة، قفل التطبيق، الصلاحيات")) { nav(Routes.SETTINGS_SECURITY) }
                ModuleTile(Icons.Filled.Devices, tr("Connected devices", "الأجهزة المتصلة"),
                    tr("Where this account is active", "أين هذا الحساب نشط")) { nav(Routes.SETTINGS_DEVICES) }
                ModuleTile(Icons.Filled.VpnKey, tr("API keys", "مفاتيح الـAPI"),
                    tr("Encrypted with the Android Keystore", "مشفّرة بـAndroid Keystore")) { nav(Routes.SETTINGS_KEYS) }
            }
        }
        item {
            GervizCard(Modifier.fillMaxWidth()) {
                ModuleTile(Icons.Filled.WorkspacePremium, tr("Subscription & usage", "الاشتراك والاستخدام"),
                    tr("Plan and token usage", "الخطة واستهلاك الرموز")) { nav(Routes.SETTINGS_SUBSCRIPTION) }
                ModuleTile(Icons.Filled.Notifications, tr("Notification settings", "إعدادات الإشعارات"),
                    tr("What GERVIZ may tell you", "ما يمكن لجيرفيز إخبارك به")) { nav(Routes.SETTINGS_NOTIFICATIONS) }
                ModuleTile(Icons.Filled.Accessibility, tr("Accessibility", "إمكانية الوصول"),
                    tr("Text size, contrast, screen reader", "حجم النص، التباين، قارئ الشاشة")) { nav(Routes.SETTINGS_ACCESSIBILITY) }
            }
        }
        item {
            GervizCard(Modifier.fillMaxWidth()) {
                ModuleTile(Icons.Filled.Help, tr("Help & support", "المساعدة والدعم"),
                    tr("Known limits and how to report", "الحدود المعروفة وكيف تبلّغ")) { nav(Routes.SETTINGS_HELP) }
                ModuleTile(Icons.Filled.Info, tr("About GERVIZ", "عن جيرفيز"),
                    tr("Version, identity, honest status", "الإصدار، الهوية، الحالة بصراحة")) { nav(Routes.SETTINGS_ABOUT) }
            }
        }
        item { Spacer(Modifier.height(16.dp)) }
    }
}

@Composable
fun BackendScreen(container: AppContainer, onBack: () -> Unit, onSignIn: () -> Unit) {
    var baseUrl by remember { mutableStateOf(container.secureStore.baseUrl) }
    var saved by remember { mutableStateOf(false) }
    var health by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Column(
        Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())
    ) {
        GervizTopBar(tr("Backend connection", "اتصال الخلفية"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            NotConnectedNote(
                tr("This app ships without a backend. It calls only the HTTPS URL you enter here; nothing is hardcoded and no backend is simulated.",
                    "التطبيق بييجي بدون خلفية. بيتصل فقط برابط HTTPS اللي تدخله هنا؛ لا شيء مثبّت في الكود ولا خلفية محاكاة.")
            )
            GervizCard(Modifier.fillMaxWidth()) {
                GervizTextField(
                    value = baseUrl,
                    onValueChange = { baseUrl = it; saved = false; health = null },
                    label = tr("Backend URL (https)", "رابط الخلفية (https)"),
                    placeholder = "https://your-jrveis-backend.example",
                    singleLine = true
                )
                Text(
                    tr("Stored encrypted on this device. Sent only to the backend you name.",
                        "يُخزَّن مشفّرًا على الجهاز. يُرسَل فقط للخلفية اللي تحددها."),
                    style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                    modifier = Modifier.padding(top = 6.dp)
                )
                Row(Modifier.padding(top = 12.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    GervizButton(tr("Save", "حفظ"), {
                        container.secureStore.baseUrl = baseUrl
                        saved = true
                    }, Modifier.weight(1f))
                    GervizOutlinedButton(
                        if (busy) tr("Testing…", "جارٍ الاختبار…") else tr("Test", "اختبار"),
                        {
                            busy = true
                            scope.launch {
                                health = try {
                                    val api = container.api()
                                    if (api == null) tr("No URL saved yet.", "لا يوجد رابط محفوظ بعد.")
                                    else "GET /health → " + api.health().toString()
                                } catch (e: Exception) {
                                    tr("Failed: ", "فشل: ") + (e.message ?: "unknown")
                                }
                                busy = false
                            }
                        },
                        Modifier.weight(1f),
                        enabled = !busy
                    )
                }
                if (saved) {
                    Text(tr("Saved.", "تم الحفظ."), color = GervizColors.Success,
                        style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 8.dp))
                }
                health?.let {
                    Text(it, color = GervizColors.TextSecondary, style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(top = 8.dp))
                }
            }
            GervizCard(Modifier.fillMaxWidth()) {
                InfoRow(tr("Session", "الجلسة"),
                    if (container.isSignedIn) tr("Token stored", "رمز محفوظ") else tr("Not signed in", "غير مسجّل"),
                    if (container.isSignedIn) GervizColors.Success else GervizColors.Warning)
                InfoRow(tr("Endpoints used", "النقاط المستخدمة"), tr("Verified API map only", "خريطة API متحقة فقط"))
                GervizOutlinedButton(tr("Sign in", "تسجيل الدخول"), onSignIn, Modifier.fillMaxWidth().padding(top = 10.dp))
            }
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
fun AccountScreen(container: AppContainer, onBack: () -> Unit, onSignOut: () -> Unit) {
    var name by remember { mutableStateOf(container.displayName) }
    var confirmSignOut by remember { mutableStateOf(false) }
    var savedNote by remember { mutableStateOf<String?>(null) }
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("Account", "الحساب"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            GervizCard(Modifier.fillMaxWidth()) {
                GervizTextField(name, { name = it }, tr("Display name", "الاسم الظاهر"))
                Row(Modifier.padding(top = 10.dp)) {
                    GervizButton(tr("Save name", "حفظ الاسم"), {
                        container.displayName = name
                        savedNote = tr("Saved on this device.", "تم الحفظ على الجهاز.")
                    })
                }
                savedNote?.let {
                    Text(it, color = GervizColors.Success, style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.padding(top = 8.dp))
                }
            }
            GervizCard(Modifier.fillMaxWidth()) {
                InfoRow(tr("Backend", "الخلفية"),
                    if (container.isBackendConfigured) container.secureStore.baseUrl else tr("Not configured", "غير مضبوط"))
                InfoRow(tr("Session", "الجلسة"),
                    if (container.isSignedIn) tr("Active", "نشطة") else tr("None", "لا توجد"),
                    if (container.isSignedIn) GervizColors.Success else GervizColors.Warning)
                InfoRow(tr("Account data", "بيانات الحساب"), tr("Owned by your backend", "ملك خلفيتك"))
            }
            GervizOutlinedButton(tr("Sign out", "تسجيل الخروج"), { confirmSignOut = true }, Modifier.fillMaxWidth())
            GervizOutlinedButton(tr("Delete account", "حذف الحساب"), {}, Modifier.fillMaxWidth(), enabled = false)
            Text(
                tr("Account deletion is handled by your backend and is not exposed in this UI build.",
                    "حذف الحساب تديره خلفيتك وغير متاح في بناء الواجهة ده."),
                style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted
            )
            Spacer(Modifier.height(20.dp))
        }
    }
    if (confirmSignOut) {
        ConfirmDialog(
            title = tr("Sign out?", "تسجيل الخروج؟"),
            message = tr("This clears the session token from this device. Your backend session stays until it expires.",
                "ده يمسح رمز الجلسة من الجهاز. جلسة الخلفية تبقى حتى تنتهي."),
            confirmLabel = tr("Sign out", "خروج"),
            onConfirm = {
                container.secureStore.sessionToken = null
                confirmSignOut = false
                onSignOut()
            },
            onDismiss = { confirmSignOut = false },
            danger = true
        )
    }
}

@Composable
fun LanguageSettingsScreen(container: AppContainer, onBack: () -> Unit) {
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(tr("Language", "اللغة"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(
                tr("The whole app switches instantly, including layout direction.",
                    "التطبيق كله يتغيّر فورًا، بما في ذلك اتجاه التخطيط."),
                style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
            )
            LangOption(container, Lang.EN, "English", "Left-to-right")
            LangOption(container, Lang.AR, "العربية", "من اليمين إلى اليسار")
            NotConnectedNote(
                tr("German, French and other languages are not implemented; this build ships Arabic and English only.",
                    "الألمانية والفرنسية وغيرها غير مطبّقة؛ البناء ده فيه العربية والإنجليزية فقط.")
            )
        }
    }
}

@Composable
private fun LangOption(container: AppContainer, lang: Lang, label: String, hint: String) {
    val selected = container.lang == lang
    GervizCard(Modifier.fillMaxWidth(), onClick = { container.lang = lang }, accent = selected) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(label, style = MaterialTheme.typography.titleLarge, color = GervizColors.TextPrimary)
                Text(hint, style = MaterialTheme.typography.bodySmall, color = GervizColors.TextMuted)
            }
            if (selected) StatusPill(tr("Selected", "مختارة"), GervizColors.Success)
        }
    }
}

@Composable
fun VoiceSettingsScreen(container: AppContainer, onBack: () -> Unit) {
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("Voice preferences", "تفضيلات الصوت"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            GervizCard(Modifier.fillMaxWidth()) {
                ToggleRow(tr("Speak replies out loud", "نطق الردود بصوت"), null, true, false, {})
                ToggleRow(tr("Wake phrase", "عبارة التنبيه"), tr("Hands-free activation", "تفعيل بدون لمس"), false, false, {})
                ToggleRow(tr("Auto-send after silence", "إرسال تلقائي بعد السكوت"), null, false, false, {})
            }
            GervizCard(Modifier.fillMaxWidth()) {
                InfoRow(tr("Voice language", "لغة الصوت"),
                    if (container.lang == Lang.AR) "العربية (مصر)" else "English")
                InfoRow(tr("Speech capture", "التقاط الصوت"), tr("Backend service", "خدمة الخلفية"))
                InfoRow(tr("Synthesis", "التوليد الصوتي"), tr("Backend service", "خدمة الخلفية"))
            }
            NotConnectedNote(
                tr("Voice capture, wake phrase and speech synthesis need backend speech endpoints. The orb states work without them.",
                    "التقاط الصوت وعبارة التنبيه والتوليد الصوتي تحتاج نقاط صوت في الخلفية. حالات الكرة تعمل بدونها.")
            )
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
fun ModelsScreen(container: AppContainer, onBack: () -> Unit) {
    var providers by remember { mutableStateOf<List<String>>(emptyList()) }
    var loaded by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) {
        val api = container.api()
        if (api == null) {
            loaded = true
            return@LaunchedEffect
        }
        try {
            providers = api.modelProviders().map { it.toString() }
        } catch (e: Exception) {
            error = e.message
        }
        loaded = true
    }
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("AI models & providers", "النماذج والمزوّدون"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            NotConnectedNote(
                tr("Model selection is backend configuration. The app reads /api/v1/models/providers and /models/health; it never stores provider keys in code.",
                    "اختيار النموذج إعداد في الخلفية. التطبيق يقرأ /api/v1/models/providers و/models/health؛ ولا يضع مفاتيح المزوّدين في الكود.")
            )
            GervizCard(Modifier.fillMaxWidth()) {
                InfoRow(tr("Routing", "التوجيه"), tr("Backend picks the model per task", "الخلفية تختار النموذج لكل مهمة"))
                InfoRow(tr("Preflight", "الفحص المسبق"), tr("Availability + quota before a run", "التوفر والحصة قبل التشغيل"))
                InfoRow(tr("Fallback", "البديل"), tr("Configured by backend", "يضبطها الباك إند"))
            }
            if (loaded && providers.isEmpty()) {
                GervizCard(Modifier.fillMaxWidth()) {
                    Text(tr("No providers loaded.", "لم يُحمَّل أي مزوّد."),
                        style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                    Text(
                        if (error != null) tr("Error: ", "خطأ: ") + error
                        else tr("Connect your backend to read the provider list.", "وصّل خلفيتك لقراءة قائمة المزوّدين."),
                        style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
                    )
                }
            }
            providers.forEach { p ->
                GervizCard(Modifier.fillMaxWidth()) {
                    Text(p, style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary)
                }
            }
            GervizCard(Modifier.fillMaxWidth()) {
                SectionHeader(tr("Keys", "المفاتيح"))
                Text(
                    tr("Add provider keys in Settings → API keys. They are encrypted with the Android Keystore and never logged.",
                        "أضف مفاتيح المزوّدين من الإعدادات ← مفاتيح الـAPI. مشفّرة بـAndroid Keystore ولا تُسجَّل."),
                    style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
                )
            }
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
fun PrivacyScreen(container: AppContainer, onBack: () -> Unit) {
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("Privacy", "الخصوصية"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            GervizCard(Modifier.fillMaxWidth()) {
                ToggleRow(tr("Persistent memory", "الذاكرة الدائمة"),
                    tr("Remember facts across sessions", "تذكّر الحقائق بين الجلسات"), true, false, {})
                ToggleRow(tr("Use conversation context", "استخدام سياق المحادثة"),
                    tr("Temporary, cleared per conversation", "مؤقت، يُمسح مع كل محادثة"), true, false, {})
                ToggleRow(tr("Share anonymous diagnostics", "مشاركة تشخيص مجهول"),
                    tr("Off by default; backend decides", "مغلق افتراضيًا؛ الخلفية تقرر"), false, false, {})
            }
            GervizCard(Modifier.fillMaxWidth()) {
                InfoRow(tr("Data location", "مكان البيانات"), tr("Your backend", "خلفيتك"))
                InfoRow(tr("On-device storage", "التخزين على الجهاز"), tr("Preferences + encrypted keys", "تفضيلات + مفاتيح مشفّرة"))
                InfoRow(tr("Retention", "مدة الاحتفاظ"), tr("Set by backend policy", "حسب سياسة الخلفية"))
            }
            NotConnectedNote(
                tr("These switches describe backend policy and are read-only in this UI build. Nothing is transmitted anywhere until a backend is configured.",
                    "المفاتيح دي توضح سياسة الخلفية وهي للقراءة فقط في بناء الواجهة ده. لا يُرسَل شيء حتى تُضبط خلفية.")
            )
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
fun SecurityScreen(container: AppContainer, onBack: () -> Unit, onKeys: () -> Unit) {
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("Security", "الأمان"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            GervizCard(Modifier.fillMaxWidth()) {
                ToggleRow(tr("App lock", "قفل التطبيق"),
                    tr("Biometric lock is not implemented in this build", "القفل بالبصمة غير مطبّق في البناء ده"), false, false, {})
                ToggleRow(tr("Require confirmation for destructive actions", "تأكيد للعمليات المدمّرة"),
                    tr("Always on in this build", "مفعّل دائمًا في البناء ده"), true, false, {})
            }
            GervizCard(Modifier.fillMaxWidth()) {
                InfoRow(tr("Session", "الجلسة"),
                    if (container.isSignedIn) tr("Token stored encrypted", "رمز مخزّن مشفّرًا") else tr("None", "لا توجد"))
                InfoRow(tr("Key storage", "تخزين المفاتيح"), tr("Android Keystore (AES-256-GCM)", "Android Keystore (AES-256-GCM)"))
                InfoRow(tr("Transport", "النقل"), tr("HTTPS only", "HTTPS فقط"))
            }
            GervizOutlinedButton(tr("Manage API keys", "إدارة مفاتيح الـAPI"), onKeys, Modifier.fillMaxWidth(), icon = Icons.Filled.VpnKey)
            NotConnectedNote(
                tr("App lock, device attestation and session revocation are backend/platform features that are not wired in this UI build.",
                    "قفل التطبيق والتحقق من الجهاز وإبطال الجلسة ميزات خلفية/منصة وغير موصولة في بناء الواجهة ده.")
            )
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
fun DevicesScreen(container: AppContainer, onBack: () -> Unit) {
    val lang = LocalLang.current
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("Connected devices", "الأجهزة المتصلة"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            SampleData.devices.forEach { d ->
                GervizCard(Modifier.fillMaxWidth()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(d.name, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                        PreviewChip()
                    }
                    Text(d.meta.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                }
            }
            NotConnectedNote(
                tr("Device sessions come from the backend. Revoking a device is not wired in this UI build.",
                    "جلسات الأجهزة تأتي من الخلفية. إبطال جهاز غير موصول في بناء الواجهة ده.")
            )
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
fun ApiKeysScreen(container: AppContainer, onBack: () -> Unit) {
    val providers = listOf("OpenAI", "Anthropic", "Google Gemini", "OpenRouter")
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("API keys", "مفاتيح الـAPI"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text(
                tr("Keys are encrypted with the Android Keystore, masked after saving, and never logged. Before a model runs, GERVIZ preflights availability and quota for the saved key.",
                    "المفاتيح مشفّرة بـAndroid Keystore وتظهر مقنّعة بعد الحفظ ولا تُسجَّل. قبل تشغيل أي نموذج يفحص جيرفيز التوفر والحصة للمفتاح المحفوظ."),
                style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
            )
            providers.forEach { provider -> ApiKeyRow(container, provider) }
            NotConnectedNote(
                tr("Keys are stored for the backend to use when you connect it. This UI build sends them nowhere.",
                    "المفاتيح تُخزَّن ليستخدمها الباك إند عند توصيله. بناء الواجهة ده لا يرسلها لأي مكان.")
            )
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
private fun ApiKeyRow(container: AppContainer, provider: String) {
    var input by remember { mutableStateOf("") }
    var masked by remember { mutableStateOf(container.secureStore.maskedApiKey(provider)) }
    var confirmDelete by remember { mutableStateOf(false) }
    GervizCard(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(provider, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, color = GervizColors.TextPrimary)
            StatusPill(
                if (container.secureStore.hasApiKey(provider)) tr("Saved", "محفوظ") else tr("Not set", "غير مضبوط"),
                if (container.secureStore.hasApiKey(provider)) GervizColors.Success else GervizColors.TextMuted
            )
        }
        Text(masked, style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary,
            modifier = Modifier.padding(top = 6.dp))
        androidx.compose.material3.OutlinedTextField(
            value = input,
            onValueChange = { input = it },
            modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
            label = { Text(tr("Paste $provider key", "الصق مفتاح $provider"), color = GervizColors.TextSecondary) },
            singleLine = true,
            visualTransformation = PasswordVisualTransformation(),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
            shape = RoundedCornerShape(GervizRadius.Control),
            colors = com.gerviz.app.core.designsystem.fieldColors()
        )
        Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            GervizButton(tr("Save key", "حفظ المفتاح"), {
                if (input.isNotBlank()) {
                    container.secureStore.putApiKey(provider, input.trim())
                    input = ""
                    masked = container.secureStore.maskedApiKey(provider)
                }
            })
            GervizOutlinedButton(tr("Delete", "حذف"), { confirmDelete = true })
        }
    }
    if (confirmDelete) {
        ConfirmDialog(
            title = tr("Delete $provider key?", "حذف مفتاح $provider؟"),
            message = tr("The key is removed from encrypted storage on this device. This cannot be undone.",
                "المفتاح يُحذف من التخزين المشفّر على الجهاز. لا يمكن التراجع."),
            confirmLabel = tr("Delete", "حذف"),
            onConfirm = {
                container.secureStore.deleteApiKey(provider)
                masked = container.secureStore.maskedApiKey(provider)
                confirmDelete = false
            },
            onDismiss = { confirmDelete = false },
            danger = true
        )
    }
}

@Composable
fun SubscriptionScreen(container: AppContainer, onBack: () -> Unit) {
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("Subscription & usage", "الاشتراك والاستخدام"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            GervizCard(Modifier.fillMaxWidth()) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(tr("Plan", "الخطة"), Modifier.weight(1f), style = MaterialTheme.typography.titleMedium,
                        color = GervizColors.TextPrimary)
                    PreviewChip()
                }
                Text(tr("No plan data: billing lives in your backend.", "لا توجد بيانات خطة: الفوترة في خلفيتك."),
                    style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary)
            }
            GervizCard(Modifier.fillMaxWidth()) {
                SectionHeader(tr("Usage this month", "الاستخدام هذا الشهر"))
                InfoRow(tr("Requests", "الطلبات"), "—")
                InfoRow(tr("Tokens", "الرموز"), "—")
                InfoRow(tr("Agent runs", "تشغيلات الوكلاء"), "—")
            }
            NotConnectedNote(
                tr("Usage statistics come from /api/v1/models/health and your backend billing. Nothing is estimated or invented here.",
                    "إحصاءات الاستخدام تأتي من /api/v1/models/health وفوترة خلفيتك. لا شيء مُقدَّر أو مختلق هنا.")
            )
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
fun AccessibilityScreen(container: AppContainer, onBack: () -> Unit) {
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("Accessibility", "إمكانية الوصول"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            GervizCard(Modifier.fillMaxWidth()) {
                InfoRow(tr("Touch targets", "أهداف اللمس"), tr("≥ 52 dp on primary actions", "≥ 52dp للإجراءات الأساسية"))
                InfoRow(tr("Contrast", "التباين"), tr("Gold on black, warm white body", "ذهبي على أسود، نص أبيض دافئ"))
                InfoRow(tr("Layout direction", "اتجاه التخطيط"),
                    if (container.lang == Lang.AR) tr("RTL active", "RTL مفعّل") else tr("LTR active", "LTR مفعّل"))
                InfoRow(tr("Text scaling", "تكبير النص"), tr("Follows system settings", "يتبع إعدادات النظام"))
            }
            NotConnectedNote(
                tr("Screen-reader labels are present on icons; a full accessibility audit has not been run on a device yet.",
                    "تسميات قارئ الشاشة موجودة على الأيقونات؛ لم يُجرَ تدقيق كامل لإمكانية الوصول على جهاز بعد.")
            )
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
fun HelpScreen(container: AppContainer, onBack: () -> Unit) {
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("Help & support", "المساعدة والدعم"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            GervizCard(Modifier.fillMaxWidth()) {
                SectionHeader(tr("Known limits in this build", "حدود معروفة في البناء ده"))
                Text(
                    tr("• No backend is bundled; every live feature needs your backend URL.\n• Voice capture and speech synthesis are backend services.\n• The terminal and code editor are read-only previews.\n• Billing, device revocation and account deletion are backend features.",
                        "• لا توجد خلفية مضمّنة؛ كل ميزة حقيقية تحتاج رابط خلفيتك.\n• التقاط الصوت والتوليد الصوتي خدمات خلفية.\n• الطرفية ومحرر الكود معاينات للقراءة فقط.\n• الفوترة وإبطال الأجهزة وحذف الحساب ميزات خلفية."),
                    style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
                )
            }
            GervizCard(Modifier.fillMaxWidth()) {
                SectionHeader(tr("Setup order", "ترتيب الإعداد"))
                Text(
                    tr("1. Settings → Backend connection → paste your HTTPS URL → Save.\n2. Test → then Sign in.\n3. Settings → API keys → add provider keys if your backend needs them.",
                        "1. الإعدادات ← اتصال الخلفية ← الصق رابط HTTPS ← حفظ.\n2. اختبار ← ثم تسجيل الدخول.\n3. الإعدادات ← مفاتيح الـAPI ← أضف مفاتيح المزوّدين إن احتاجتها خلفيتك."),
                    style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
                )
            }
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
fun AboutScreen(container: AppContainer, onBack: () -> Unit) {
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("About GERVIZ", "عن جيرفيز"), onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            GervizCard(Modifier.fillMaxWidth(), accent = true) {
                Text("GERVIZ", style = MaterialTheme.typography.displayMedium, color = GervizColors.GoldHighlight)
                Text(
                    tr("Intelligent personal AI operating environment · Android front-end",
                        "بيئة تشغيل شخصية للذكاء الاصطناعي · واجهة أندرويد"),
                    style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
                )
            }
            GervizCard(Modifier.fillMaxWidth()) {
                InfoRow(tr("Version", "الإصدار"), "${com.gerviz.app.BuildConfig.VERSION_NAME} (debug)")
                InfoRow(tr("Identity", "الهوية"), tr("Copper/gold orb on cinematic black", "كرة نحاسية/ذهبية على أسود سينمائي"))
                InfoRow(tr("Agents", "الوكلاء"), tr("40 · 20 departments", "40 · 20 قسمًا"))
                InfoRow(tr("Languages", "اللغات"), tr("Arabic + English, full RTL", "العربية + الإنجليزية، RTL كامل"))
                InfoRow(tr("Backend", "الخلفية"), tr("Yours · not bundled", "خلفيتك · غير مضمّنة"))
            }
            Text(
                tr("GERVIZ is the Android experience layer. Every number that is not from your backend is marked as a preview.",
                    "جيرفيز هو طبقة تجربة أندرويد. كل رقم لا يأتي من خلفيتك معلَّم كمعاينة."),
                style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted
            )
            Spacer(Modifier.height(20.dp))
        }
    }
}
