package com.gerviz.app.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.designsystem.GervizButton
import com.gerviz.app.core.designsystem.GervizCard
import com.gerviz.app.core.designsystem.GervizColors
import com.gerviz.app.core.designsystem.GervizOrb
import com.gerviz.app.core.designsystem.GervizOutlinedButton
import com.gerviz.app.core.designsystem.GervizRadius
import com.gerviz.app.core.designsystem.GervizSpacing
import com.gerviz.app.core.designsystem.GervizTextField
import com.gerviz.app.core.designsystem.ModuleTile
import com.gerviz.app.core.designsystem.NotConnectedNote
import com.gerviz.app.core.designsystem.OrbState
import com.gerviz.app.core.designsystem.SegmentedTabs
import com.gerviz.app.core.designsystem.StatusPill
import com.gerviz.app.core.i18n.Lang
import com.gerviz.app.core.i18n.tr
import com.gerviz.app.core.network.LoginRequest
import kotlinx.coroutines.launch

@Composable
fun SplashScreen(onDone: () -> Unit) {
    LaunchedEffect(Unit) {
        kotlinx.coroutines.delay(1400)
        onDone()
    }
    Column(
        Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        GervizOrb(OrbState.THINKING, Modifier.size(240.dp))
        Spacer(Modifier.height(18.dp))
        Text("GERVIZ", style = MaterialTheme.typography.displayLarge, color = GervizColors.GoldHighlight)
        Text(
            tr("Intelligent personal AI operating environment", "بيئة تشغيل شخصية ذكية"),
            color = GervizColors.TextSecondary,
            style = MaterialTheme.typography.bodyMedium
        )
    }
}

/** Onboarding from brief section 5A: welcome, capabilities, language, permissions, privacy, personalisation. */
@Composable
fun OnboardingScreen(container: AppContainer, onDone: () -> Unit) {
    var step by remember { mutableIntStateOf(0) }
    val context = LocalContext.current
    var micGranted by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        )
    }
    var notifGranted by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        )
    }
    val micLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { micGranted = it }
    val notifLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { notifGranted = it }
    var name by remember { mutableStateOf(container.displayName) }
    val steps = 6

    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).statusBarsPadding()) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = GervizSpacing.Screen, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                repeat(steps) { i ->
                    Box(
                        Modifier.weight(1f).height(3.dp).clip(RoundedCornerShape(2.dp))
                            .background(if (i <= step) GervizColors.GoldAccent else GervizColors.BorderSubtle)
                    )
                }
            }
            Spacer(Modifier.width(12.dp))
            Text("${step + 1}/$steps", style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
        }

        Column(
            Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(horizontal = GervizSpacing.Screen),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            when (step) {
                0 -> {
                    Spacer(Modifier.height(24.dp))
                    GervizOrb(OrbState.IDLE, Modifier.size(220.dp))
                    Spacer(Modifier.height(24.dp))
                    Text("GERVIZ", style = MaterialTheme.typography.displayLarge, color = GervizColors.GoldHighlight)
                    Text(
                        tr(
                            "A voice-first AI operating environment: one orb, forty agents, and an authorised development workspace.",
                            "بيئة تشغيل ذكاء اصطناعي تعمل بالصوت: كرة واحدة، أربعون وكيلًا، ومساحة تطوير بصلاحيات واضحة."
                        ),
                        textAlign = TextAlign.Center,
                        color = GervizColors.TextSecondary,
                        modifier = Modifier.padding(top = 12.dp)
                    )
                }
                1 -> {
                    Spacer(Modifier.height(12.dp))
                    Text(tr("What GERVIZ does", "ما يفعله جيرفيز"), style = MaterialTheme.typography.headlineMedium, color = GervizColors.TextPrimary)
                    Spacer(Modifier.height(16.dp))
                    GervizCard(Modifier.fillMaxWidth()) {
                        ModuleTile(Icons.Filled.Mic, tr("Talk instead of typing", "تكلّم بدل الكتابة"),
                            tr("The orb listens, thinks and answers in Arabic or English.", "الكرة تستمع وتفكر وتجيب بالعربية أو الإنجليزية.")) {}
                    }
                    Spacer(Modifier.height(10.dp))
                    GervizCard(Modifier.fillMaxWidth()) {
                        ModuleTile(Icons.Filled.Groups, tr("Forty specialist agents", "أربعون وكيلًا متخصصًا"),
                            tr("Grouped in twenty departments, each with its own permissions.", "موزّعون على عشرين قسمًا، ولكل وكيل صلاحياته.")) {}
                    }
                    Spacer(Modifier.height(10.dp))
                    GervizCard(Modifier.fillMaxWidth()) {
                        ModuleTile(Icons.Filled.AutoAwesome, tr("An authorised dev workspace", "مساحة تطوير بصلاحيات"),
                            tr("Review diffs, approve changes, roll back — nothing deploys silently.", "راجع الفروق، وافق على التغييرات، وارجع للخلف — لا نشر صامت.")) {}
                    }
                }
                2 -> {
                    Spacer(Modifier.height(12.dp))
                    Text(tr("Choose your language", "اختر لغتك"), style = MaterialTheme.typography.headlineMedium, color = GervizColors.TextPrimary)
                    Text(
                        tr("You can change this later in Settings. Arabic switches the whole app to RTL.",
                            "تقدر تغيّرها بعدين من الإعدادات. العربية تحوّل التطبيق كله إلى RTL."),
                        color = GervizColors.TextSecondary,
                        modifier = Modifier.padding(vertical = 10.dp)
                    )
                    Spacer(Modifier.height(10.dp))
                    LangChoice(container, Lang.EN, "English", "Left-to-right layout")
                    Spacer(Modifier.height(10.dp))
                    LangChoice(container, Lang.AR, "العربية", "تخطيط من اليمين إلى اليسار")
                }
                3 -> {
                    Spacer(Modifier.height(12.dp))
                    Text(tr("Permissions", "الصلاحيات"), style = MaterialTheme.typography.headlineMedium, color = GervizColors.TextPrimary)
                    Text(
                        tr("GERVIZ asks only for what the voice experience needs. You can decline and still use the app.",
                            "جيرفيز يطلب فقط ما يحتاجه تجربة الصوت. تقدر ترفض وتستخدم التطبيق عادي."),
                        color = GervizColors.TextSecondary,
                        modifier = Modifier.padding(vertical = 10.dp)
                    )
                    PermissionRow(
                        icon = Icons.Filled.Mic,
                        title = tr("Microphone", "الميكروفون"),
                        body = tr("Lets the orb listen while you hold the voice screen. Audio is not recorded in the background.",
                            "يسمح للكرة بالاستماع أثناء شاشة الصوت فقط. لا يُسجَّل صوت في الخلفية."),
                        granted = micGranted,
                        onRequest = { micLauncher.launch(Manifest.permission.RECORD_AUDIO) }
                    )
                    Spacer(Modifier.height(10.dp))
                    PermissionRow(
                        icon = Icons.Filled.Notifications,
                        title = tr("Notifications", "الإشعارات"),
                        body = tr("Tells you when an agent finishes, fails, or needs your approval.",
                            "يخبرك عندما ينتهي وكيل أو يفشل أو يحتاج موافقتك."),
                        granted = notifGranted,
                        onRequest = { notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }
                    )
                }
                4 -> {
                    Spacer(Modifier.height(12.dp))
                    Text(tr("Privacy and security", "الخصوصية والأمان"), style = MaterialTheme.typography.headlineMedium, color = GervizColors.TextPrimary)
                    Spacer(Modifier.height(14.dp))
                    GervizCard(Modifier.fillMaxWidth()) {
                        ModuleTile(Icons.Filled.Lock, tr("Keys stay on this device", "المفاتيح تبقى على الجهاز"),
                            tr("API keys are encrypted with the Android Keystore and shown masked.", "مفاتيح الـAPI مشفّرة بـAndroid Keystore وتظهر مقنّعة.")) {}
                        ModuleTile(Icons.Filled.Lock, tr("Your backend, your data", "خلفيتك، بياناتك"),
                            tr("Nothing is sent anywhere until you enter your backend URL and sign in.", "لا يُرسَل شيء حتى تدخل رابط خلفيتك وتسجّل الدخول.")) {}
                    }
                    Spacer(Modifier.height(10.dp))
                    NotConnectedNote(
                        tr("This build is UI only. The backend is yours and is not bundled, mocked or faked here.",
                            "هذا البناء واجهة فقط. الخلفية بتاعتك وغير مضمّنة ولا محاكاة هنا.")
                    )
                }
                else -> {
                    Spacer(Modifier.height(12.dp))
                    Text(tr("What should GERVIZ call you?", "جيرفيز يناديك إزاي؟"), style = MaterialTheme.typography.headlineMedium, color = GervizColors.TextPrimary)
                    Text(
                        tr("Only used for the greeting on the home screen.", "يُستخدم فقط للتحية في الشاشة الرئيسية."),
                        color = GervizColors.TextSecondary,
                        modifier = Modifier.padding(vertical = 10.dp)
                    )
                    GervizTextField(name, { name = it }, tr("Your name", "اسمك"), placeholder = "Mahmoud")
                    Spacer(Modifier.height(20.dp))
                    GervizOrb(OrbState.SUCCESS, Modifier.size(140.dp))
                    Text(
                        tr("Setup complete. Sign in to connect your backend.", "الإعداد خلص. سجّل الدخول لتوصيل خلفيتك."),
                        color = GervizColors.TextSecondary,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 12.dp)
                    )
                }
            }
            Spacer(Modifier.height(24.dp))
        }

        Row(
            Modifier.fillMaxWidth().padding(GervizSpacing.Screen),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            if (step > 0) {
                GervizOutlinedButton(tr("Back", "رجوع"), { step -= 1 }, Modifier.weight(1f))
            }
            GervizButton(
                text = if (step == steps - 1) tr("Enter GERVIZ", "ادخل جيرفيز") else tr("Continue", "متابعة"),
                onClick = {
                    if (step == steps - 1) {
                        container.displayName = name
                        container.onboardingDone = true
                        onDone()
                    } else step += 1
                },
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
private fun LangChoice(container: AppContainer, lang: Lang, label: String, hint: String) {
    val selected = container.lang == lang
    GervizCard(
        Modifier.fillMaxWidth(),
        onClick = { container.lang = lang },
        accent = selected
    ) {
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
private fun PermissionRow(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    body: String,
    granted: Boolean,
    onRequest: () -> Unit
) {
    GervizCard(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(icon, contentDescription = null, tint = GervizColors.GoldAccent, modifier = Modifier.size(20.dp))
            Spacer(Modifier.width(10.dp))
            Text(title, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, color = GervizColors.TextPrimary)
            StatusPill(
                if (granted) tr("Granted", "ممنوحة") else tr("Not granted", "غير ممنوحة"),
                if (granted) GervizColors.Success else GervizColors.TextMuted
            )
        }
        Text(body, style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary, modifier = Modifier.padding(top = 6.dp))
        if (!granted) {
            GervizOutlinedButton(tr("Allow", "السماح"), onRequest, Modifier.padding(top = 10.dp))
        }
    }
}

/** Sign in / register / recover against the user's own backend. */
@Composable
fun AuthScreen(container: AppContainer, onDone: () -> Unit, onBack: (() -> Unit)? = null) {
    var mode by remember { mutableIntStateOf(0) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var baseUrl by remember { mutableStateOf(container.secureStore.baseUrl) }
    var error by remember { mutableStateOf<String?>(null) }
    var info by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Column(
        Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).statusBarsPadding()
            .verticalScroll(rememberScrollState()).padding(GervizSpacing.Screen)
    ) {
        if (onBack != null) {
            GervizOutlinedButton(tr("Back", "رجوع"), onBack, Modifier.fillMaxWidth())
            Spacer(Modifier.height(12.dp))
        }
        GervizOrb(OrbState.IDLE, Modifier.size(120.dp).align(Alignment.CenterHorizontally))
        Text(
            tr("Connect your GERVIZ backend", "وصّل خلفية جيرفيز"),
            style = MaterialTheme.typography.headlineSmall,
            color = GervizColors.TextPrimary,
            modifier = Modifier.padding(top = 14.dp)
        )
        Text(
            tr("The Android app talks only to the backend you own. No backend is bundled with this app.",
                "تطبيق أندرويد يتصل فقط بالخلفية اللي تملكها. لا توجد خلفية مضمّنة في التطبيق."),
            style = MaterialTheme.typography.bodySmall,
            color = GervizColors.TextSecondary,
            modifier = Modifier.padding(top = 6.dp, bottom = 14.dp)
        )
        GervizTextField(
            value = baseUrl,
            onValueChange = { baseUrl = it; error = null },
            label = tr("Backend URL (https)", "رابط الخلفية (https)"),
            placeholder = "https://your-jrveis-backend.example"
        )
        Spacer(Modifier.height(12.dp))
        SegmentedTabs(
            listOf(tr("Sign in", "دخول"), tr("Register", "تسجيل"), tr("Recover", "استعادة")),
            mode,
            { mode = it; error = null; info = null }
        )
        Spacer(Modifier.height(12.dp))
        GervizTextField(email, { email = it; error = null }, tr("Email", "البريد الإلكتروني"), placeholder = "you@example.com")
        Spacer(Modifier.height(10.dp))
        androidx.compose.material3.OutlinedTextField(
            value = password,
            onValueChange = { password = it; error = null },
            modifier = Modifier.fillMaxWidth(),
            label = { Text(tr("Password", "كلمة المرور"), color = GervizColors.TextSecondary) },
            singleLine = true,
            visualTransformation = PasswordVisualTransformation(),
            shape = RoundedCornerShape(GervizRadius.Control),
            colors = com.gerviz.app.core.designsystem.fieldColors()
        )
        error?.let {
            Text(it, color = GervizColors.Error, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 10.dp))
        }
        info?.let {
            Text(it, color = GervizColors.Success, style = MaterialTheme.typography.bodySmall, modifier = Modifier.padding(top = 10.dp))
        }
        Spacer(Modifier.height(16.dp))
        GervizButton(
            text = when (mode) {
                0 -> if (busy) tr("Signing in…", "جارٍ الدخول…") else tr("Sign in", "دخول")
                1 -> if (busy) tr("Creating…", "جارٍ الإنشاء…") else tr("Create account", "إنشاء حساب")
                else -> tr("Send recovery request", "إرسال طلب الاستعادة")
            },
            onClick = {
                container.secureStore.baseUrl = baseUrl
                if (mode == 2) {
                    info = tr("Recovery is handled by your backend and is not wired in this UI build.",
                        "الاستعادة يديرها الباك إند، وغير موصولة في بناء الواجهة ده.")
                    return@GervizButton
                }
                val api = container.api()
                if (api == null) {
                    error = tr("Enter your backend URL first.", "أدخل رابط الخلفية أولًا.")
                    return@GervizButton
                }
                busy = true
                error = null
                scope.launch {
                    try {
                        val req = LoginRequest(email.trim(), password)
                        val res = if (mode == 0) api.login(req) else api.register(req)
                        val token = res.token ?: res.accessToken
                        if (token.isNullOrBlank()) {
                            error = tr("Backend returned no token.", "الخلفية لم تُرجع رمزًا.")
                        } else {
                            container.secureStore.sessionToken = token
                            onDone()
                        }
                    } catch (e: Exception) {
                        error = e.message ?: tr("Request failed", "فشل الطلب")
                    }
                    busy = false
                }
            },
            modifier = Modifier.fillMaxWidth(),
            enabled = !busy
        )
        Spacer(Modifier.height(14.dp))
        NotConnectedNote(
            tr("Live sign-in needs your backend running and its HTTPS URL. Until then the app stays in an honest not-connected state.",
                "تسجيل الدخول الحقيقي يحتاج خلفيتك شغّالة ورابط HTTPS. قبل كده التطبيق يفضل في حالة غير متصل بصراحة.")
        )
    }
}
