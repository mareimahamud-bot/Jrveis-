package com.gerviz.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.ArrowForward
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.Extension
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.TaskAlt
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.AgentCatalog
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.data.PreviewConversation
import com.gerviz.app.core.data.PreviewTask
import com.gerviz.app.core.data.SampleData
import com.gerviz.app.core.data.TaskState
import com.gerviz.app.core.designsystem.GervizButton
import com.gerviz.app.core.designsystem.GervizCard
import com.gerviz.app.core.designsystem.GervizColors
import com.gerviz.app.core.designsystem.GervizOrb
import com.gerviz.app.core.designsystem.GervizOutlinedButton
import com.gerviz.app.core.designsystem.GervizRadius
import com.gerviz.app.core.designsystem.GervizSpacing
import com.gerviz.app.core.designsystem.ModuleTile
import com.gerviz.app.core.designsystem.NotConnectedNote
import com.gerviz.app.core.designsystem.OrbState
import com.gerviz.app.core.designsystem.label
import com.gerviz.app.core.designsystem.PreviewChip
import com.gerviz.app.core.designsystem.SectionHeader
import com.gerviz.app.core.designsystem.StatusPill
import com.gerviz.app.core.i18n.LocalLang
import com.gerviz.app.core.i18n.tr
import com.gerviz.app.ui.navigation.Routes
import java.util.Calendar

@Composable
fun HomeScreen(container: AppContainer, nav: (String) -> Unit) {
    val lang = LocalLang.current
    var input by remember { mutableStateOf("") }
    val hour = remember { Calendar.getInstance().get(Calendar.HOUR_OF_DAY) }
    val greeting = when {
        hour < 12 -> tr("Good morning", "صباح الخير")
        hour < 17 -> tr("Good afternoon", "مساء الخير")
        else -> tr("Good evening", "مساء الخير")
    }
    val name = container.displayName.ifBlank { tr("Mahmoud", "محمود") }
    val running = SampleData.tasks.filter { it.state == TaskState.RUNNING }
    val pending = SampleData.tasks.filter { it.state == TaskState.WAITING || it.state == TaskState.QUEUED }
    val working = AgentCatalog.agents.filter { it.status == com.gerviz.app.core.data.AgentStatus.WORKING }

    LazyColumn(
        Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary),
        contentPadding = androidx.compose.foundation.layout.PaddingValues(
            start = GervizSpacing.Screen, end = GervizSpacing.Screen, top = 12.dp, bottom = 28.dp
        ),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("$greeting، $name".replace("،", if (lang.code == "ar") "،" else ","),
                        style = MaterialTheme.typography.headlineMedium, color = GervizColors.TextPrimary)
                    Text(
                        tr("GERVIZ is ready when you are.", "جيرفيز جاهز لما تحب."),
                        style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
                    )
                }
                IconButton({ nav(Routes.NOTIFICATIONS) }) {
                    Icon(Icons.Filled.Notifications, contentDescription = tr("Notifications", "الإشعارات"), tint = GervizColors.GoldAccent)
                }
            }
        }

        item {
            Box(
                Modifier.fillMaxWidth()
                    .clip(RoundedCornerShape(24.dp))
                    .background(GervizColors.BackgroundSecondary)
                    .clickable { nav(Routes.VOICE) }
                    .padding(vertical = 8.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    GervizOrb(OrbState.IDLE, Modifier.size(230.dp))
                    StatusPill(
                        text = if (container.isBackendConfigured) tr("Backend configured", "الخلفية مضبوطة")
                        else tr("Not connected", "غير متصل"),
                        color = if (container.isBackendConfigured) GervizColors.Success else GervizColors.Warning
                    )
                    Text(
                        tr("Tap the orb to talk", "اضغط الكرة لتتكلم"),
                        style = MaterialTheme.typography.bodySmall,
                        color = GervizColors.TextMuted,
                        modifier = Modifier.padding(top = 8.dp)
                    )
                }
            }
        }

        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                androidx.compose.material3.OutlinedTextField(
                    value = input,
                    onValueChange = { input = it },
                    modifier = Modifier.weight(1f),
                    placeholder = { Text(tr("Ask GERVIZ or give a command…", "اسأل جيرفيز أو أعطه أمر…"), color = GervizColors.TextMuted) },
                    singleLine = true,
                    shape = RoundedCornerShape(GervizRadius.Control),
                    colors = com.gerviz.app.core.designsystem.fieldColors()
                )
                Spacer(Modifier.width(8.dp))
                IconButton(
                    onClick = { nav(Routes.CHAT) },
                    modifier = Modifier.size(52.dp).clip(CircleShape).background(GervizColors.CopperPrimary)
                ) { Icon(Icons.Filled.Send, contentDescription = tr("Send", "إرسال"), tint = GervizColors.TextPrimary) }
            }
        }

        if (!container.isBackendConfigured) {
            item {
                NotConnectedNote(
                    tr("No backend URL yet, so nothing here is live: the orb, agents, tasks and activity below are UI previews. Add your backend URL in Settings to make them real.",
                        "لا يوجد رابط خلفية بعد، فمفيش حاجة حقيقية هنا: الكرة والوكلاء والمهام والنشاط تحت دي معاينة واجهة. أضف رابط خلفيتك في الإعدادات لتفعيلها.")
                )
            }
        }

        item {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(listOf(
                    tr("Summarise my tasks", "لخّص مهامي"),
                    tr("Route a task to the best agent", "وجّه مهمة لأفضل وكيل"),
                    tr("What changed in the build?", "إيه اللي اتغيّر في البناء؟"),
                    tr("Plan my day", "خطّط يومي")
                )) { q ->
                    Box(
                        Modifier.clip(RoundedCornerShape(GervizRadius.Pill))
                            .background(GervizColors.SurfacePrimary)
                            .clickable { nav(Routes.CHAT) }
                            .padding(horizontal = 14.dp, vertical = 9.dp)
                    ) { Text(q, style = MaterialTheme.typography.labelMedium, color = GervizColors.GoldAccent) }
                }
            }
        }

        item {
            SectionHeader(tr("Current activity", "النشاط الحالي"), action = { PreviewChip() })
            GervizCard(Modifier.fillMaxWidth()) {
                if (running.isEmpty()) {
                    Text(tr("No agent is running a task.", "لا يوجد وكيل ينفّذ مهمة."), color = GervizColors.TextSecondary)
                } else {
                    running.forEachIndexed { i, t ->
                        TaskLine(t)
                        if (i != running.lastIndex) Spacer(Modifier.height(10.dp))
                    }
                }
                Text(
                    tr("Live activity comes from /api/v1/tasks when connected.", "النشاط الحقيقي يأتي من /api/v1/tasks عند الاتصال."),
                    style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                    modifier = Modifier.padding(top = 10.dp)
                )
            }
        }

        item {
            SectionHeader(tr("Active agents", "الوكلاء النشطون"), action = {
                Row(Modifier.clickable { nav(Routes.AGENTS) }, verticalAlignment = Alignment.CenterVertically) {
                    Text(tr("All 40", "الـ40"), style = MaterialTheme.typography.labelMedium, color = GervizColors.GoldAccent)
                    Icon(Icons.Filled.ArrowForward, contentDescription = null, tint = GervizColors.GoldAccent, modifier = Modifier.size(14.dp))
                }
            })
            GervizCard(Modifier.fillMaxWidth(), onClick = { nav(Routes.AGENTS) }) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("${working.size}", style = MaterialTheme.typography.headlineLarge, color = GervizColors.GoldHighlight)
                    Spacer(Modifier.width(10.dp))
                    Column {
                        Text(tr("agents working now", "وكيل يعمل الآن"), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                        Text(
                            tr("40 agents · 20 departments", "40 وكيلًا · 20 قسمًا"),
                            style = MaterialTheme.typography.bodySmall, color = GervizColors.TextMuted
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(working) { a ->
                        StatusPill(a.name, GervizColors.Success)
                    }
                }
            }
        }

        item {
            SectionHeader(tr("Pending tasks", "مهام معلّقة"), action = {
                Text(tr("View all", "الكل"), Modifier.clickable { nav(Routes.TASKS) },
                    style = MaterialTheme.typography.labelMedium, color = GervizColors.GoldAccent)
            })
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                pending.forEach { t ->
                    GervizCard(Modifier.fillMaxWidth(), onClick = { nav(Routes.TASKS) }) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(t.title.of(lang), Modifier.weight(1f), style = MaterialTheme.typography.titleSmall,
                                color = GervizColors.TextPrimary, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Spacer(Modifier.width(8.dp))
                            StatusPill(t.state.name, stateColor(t.state))
                        }
                        Text(t.meta.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                            modifier = Modifier.padding(top = 4.dp))
                    }
                }
            }
        }

        item {
            SectionHeader(tr("Recent conversations", "محادثات حديثة"), action = {
                Text(tr("All", "الكل"), Modifier.clickable { nav(Routes.CONVERSATIONS) },
                    style = MaterialTheme.typography.labelMedium, color = GervizColors.GoldAccent)
            })
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SampleData.conversations.take(3).forEach { c -> ConversationRow(c) { nav(Routes.chatThread(c.id)) } }
            }
        }

        item {
            SectionHeader(tr("Contextual suggestions", "اقتراحات حسب السياق"))
            GervizCard(Modifier.fillMaxWidth()) {
                SuggestionLine(tr("Two changes are waiting for your approval in the dev workspace.", "تغييران في انتظار موافقتك في مساحة التطوير"), Routes.DEV, nav)
                SuggestionLine(tr("VERIFY finished acceptance checks for the Agent Center.", "VERIFY خلّص فحوص القبول لمركز الوكلاء"), Routes.AGENTS, nav)
                SuggestionLine(tr("Your memory has 5 saved items; review what GERVIZ keeps.", "ذاكرتك فيها 5 عناصر محفوظة؛ راجع ما يحتفظ به جيرفيز"), Routes.MEMORY, nav)
            }
        }

        item {
            SectionHeader(tr("Modules", "الوحدات"))
            GervizCard(Modifier.fillMaxWidth()) {
                ModuleTile(Icons.Filled.Code, tr("Development workspace", "مساحة التطوير"),
                    tr("Projects, code, terminal, builds, approvals", "مشاريع، كود، طرفية، بناء، موافقات")) { nav(Routes.DEV) }
                ModuleTile(Icons.Filled.Extension, tr("Tools & integrations", "الأدوات والتكاملات"),
                    tr("Connected, available, unavailable", "موصول، متاح، غير متاح")) { nav(Routes.INTEGRATIONS) }
                ModuleTile(Icons.Filled.Storage, tr("Memory & knowledge", "الذاكرة والمعرفة"),
                    tr("What is remembered, and for how long", "ما يُحفظ، ولكم مدة")) { nav(Routes.MEMORY) }
                ModuleTile(Icons.Filled.Folder, tr("Files", "الملفات"),
                    tr("Documents, images, code, data", "مستندات، صور، كود، بيانات")) { nav(Routes.FILES) }
                ModuleTile(Icons.Filled.TaskAlt, tr("Tasks & automation", "المهام والأتمتة"),
                    tr("Workflows, triggers, actions, logs", "سير عمل، محفزات، إجراءات، سجلات")) { nav(Routes.WORKFLOWS) }
                ModuleTile(Icons.Filled.Settings, tr("Profile & settings", "الملف والإعدادات"),
                    tr("Language, models, privacy, keys", "اللغة، النماذج، الخصوصية، المفاتيح")) { nav(Routes.PROFILE) }
            }
        }
    }
}

@Composable
private fun SuggestionLine(text: String, route: String, nav: (String) -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable { nav(route) }.padding(vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(Icons.Filled.AutoAwesome, contentDescription = null, tint = GervizColors.CopperPrimary, modifier = Modifier.size(15.dp))
        Spacer(Modifier.width(8.dp))
        Text(text, Modifier.weight(1f), style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary)
        Icon(Icons.Filled.ArrowForward, contentDescription = null, tint = GervizColors.TextMuted, modifier = Modifier.size(14.dp))
    }
}

@Composable
fun ConversationRow(c: PreviewConversation, onClick: () -> Unit) {
    val lang = LocalLang.current
    GervizCard(Modifier.fillMaxWidth(), onClick = onClick) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(c.title.of(lang), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary,
                    maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(c.preview.of(lang), style = MaterialTheme.typography.bodySmall, color = GervizColors.TextMuted,
                    maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Spacer(Modifier.width(8.dp))
            Text(c.time.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
        }
    }
}

@Composable
fun TaskLine(t: PreviewTask) {
    val lang = LocalLang.current
    val agent = AgentCatalog.find(t.agentId)
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(8.dp).clip(CircleShape).background(stateColor(t.state)))
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(t.title.of(lang), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary,
                maxLines = 2, overflow = TextOverflow.Ellipsis)
            Text("${agent?.name ?: t.agentId} · ${t.meta.of(lang)}", style = MaterialTheme.typography.labelSmall,
                color = GervizColors.TextMuted)
        }
        Spacer(Modifier.width(8.dp))
        StatusPill(t.state.name, stateColor(t.state))
    }
}

fun stateColor(state: TaskState) = when (state) {
    TaskState.RUNNING -> GervizColors.GoldAccent
    TaskState.DONE -> GervizColors.Success
    TaskState.FAILED -> GervizColors.Error
    TaskState.WAITING -> GervizColors.Warning
    TaskState.QUEUED -> GervizColors.TextMuted
}

/** Immersive voice screen (brief 5C). Capture and synthesis belong to the backend/voice layer. */
@Composable
fun VoiceScreen(onBack: () -> Unit, onOpenSettings: () -> Unit) {
    var state by remember { mutableIntStateOf(0) }
    val states = listOf(OrbState.LISTENING, OrbState.THINKING, OrbState.SPEAKING, OrbState.IDLE)
    var paused by remember { mutableStateOf(false) }
    var transcript by remember { mutableStateOf(tr("Listening… speak now", "يستمع… اتكلم الآن")) }
    val orb = states[state]

    Column(
        Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).padding(GervizSpacing.Screen),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onBack) { Icon(Icons.Filled.ArrowBack, tr("Back", "رجوع"), tint = GervizColors.TextPrimary) }
            Text(tr("Voice", "الصوت"), Modifier.weight(1f), style = MaterialTheme.typography.titleLarge, color = GervizColors.TextPrimary)
            StatusPill(orb.label(LocalLang.current), GervizColors.GoldAccent)
        }
        Spacer(Modifier.height(18.dp))
        Box(Modifier.weight(1f), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                GervizOrb(orb, Modifier.size(300.dp), audioLevel = if (orb == OrbState.LISTENING || orb == OrbState.SPEAKING) 0.65f else 0f)
                Spacer(Modifier.height(20.dp))
                Text(transcript, style = MaterialTheme.typography.titleMedium, color = GervizColors.TextPrimary,
                    textAlign = TextAlign.Center, modifier = Modifier.padding(horizontal = 12.dp))
                Text(
                    tr("Live transcription needs the backend speech endpoint.", "النسخ الحي يحتاج نقطة الصوت في الخلفية."),
                    style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                    modifier = Modifier.padding(top = 6.dp)
                )
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            GervizButton(
                text = if (paused) tr("Resume", "استئناف") else tr("Pause", "إيقاف مؤقت"),
                onClick = {
                    paused = !paused
                    transcript = if (paused) tr("Paused", "متوقف مؤقتًا") else tr("Listening… speak now", "يستمع… اتكلم الآن")
                },
                modifier = Modifier.weight(1f)
            )
            GervizOutlinedButton(
                text = if (orb == OrbState.LISTENING) tr("Stop", "إيقاف") else tr("Listen", "استماع"),
                onClick = {
                    if (orb == OrbState.LISTENING) {
                        state = 1; transcript = tr("Thinking…", "يفكر…")
                    } else {
                        state = 0; transcript = tr("Listening… speak now", "يستمع… اتكلم الآن")
                    }
                },
                modifier = Modifier.weight(1f),
                icon = if (orb == OrbState.LISTENING) Icons.Filled.Stop else Icons.Filled.Mic
            )
        }
        Spacer(Modifier.height(10.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            GervizOutlinedButton(tr("Interrupt", "مقاطعة"), {
                state = 0; transcript = tr("Interrupted — listening again", "تمت المقاطعة — يستمع من جديد")
            }, Modifier.weight(1f))
            GervizOutlinedButton(tr("Voice settings", "إعدادات الصوت"), onOpenSettings, Modifier.weight(1f), icon = Icons.Filled.Settings)
        }
        Spacer(Modifier.height(16.dp))
        Text(
            tr("Voice history", "سجل الصوت"),
            style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary,
            modifier = Modifier.fillMaxWidth()
        )
        Column(Modifier.fillMaxWidth().padding(top = 8.dp)) {
            listOf(
                tr("What is on my plate today?", "إيه اللي عندي النهاردة؟"),
                tr("Open the SARUR launch checklist", "افتح قائمة إطلاق سارور"),
                tr("Run the nightly build", "شغّل البناء الليلي")
            ).forEach { line ->
                Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.History, contentDescription = null, tint = GervizColors.TextMuted, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(line, style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary)
                }
            }
        }
    }
}
