package com.gerviz.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.AgentCatalog
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.data.Priority
import com.gerviz.app.core.data.PreviewTask
import com.gerviz.app.core.data.PreviewWorkflow
import com.gerviz.app.core.data.SampleData
import com.gerviz.app.core.data.TaskState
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
import com.gerviz.app.core.designsystem.MetricTile
import com.gerviz.app.core.designsystem.NotConnectedNote
import com.gerviz.app.core.designsystem.PreviewChip
import com.gerviz.app.core.designsystem.SectionHeader
import com.gerviz.app.core.designsystem.SegmentedTabs
import com.gerviz.app.core.designsystem.StatusPill
import com.gerviz.app.core.designsystem.ToggleRow
import com.gerviz.app.core.i18n.LocalLang
import com.gerviz.app.core.i18n.tr
import kotlinx.coroutines.launch

@Composable
fun priorityLabel(p: Priority): String = when (p) {
    Priority.CRITICAL -> tr("Critical", "حرجة")
    Priority.HIGH -> tr("High", "عالية")
    Priority.MEDIUM -> tr("Medium", "متوسطة")
    Priority.LOW -> tr("Low", "منخفضة")
}

fun priorityColor(p: Priority) = when (p) {
    Priority.CRITICAL -> GervizColors.Error
    Priority.HIGH -> GervizColors.SoftOrange
    Priority.MEDIUM -> GervizColors.Warning
    Priority.LOW -> GervizColors.TextMuted
}

@Composable
fun TasksScreen(container: AppContainer, onOpenWorkflow: (String) -> Unit, onBack: (() -> Unit)? = null) {
    var tab by remember { mutableIntStateOf(0) }
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(
            title = tr("Tasks & automation", "المهام والأتمتة"),
            subtitle = tr("What GERVIZ is doing, and why", "ما يفعله جيرفيز، ولماذا"),
            onBack = onBack
        )
        Column(Modifier.padding(horizontal = GervizSpacing.Screen)) {
            SegmentedTabs(listOf(tr("Tasks", "المهام"), tr("Automation", "الأتمتة")), tab, { tab = it })
            Spacer(Modifier.height(10.dp))
        }
        if (tab == 0) TaskList(container) else AutomationList(onOpenWorkflow)
    }
}

@Composable
private fun TaskList(container: AppContainer) {
    val lang = LocalLang.current
    val scope = rememberCoroutineScope()
    var expandedId by remember { mutableStateOf<String?>(null) }
    var showCreate by remember { mutableStateOf(false) }
    var title by remember { mutableStateOf("") }
    var agentId by remember { mutableStateOf("AGT-01") }
    var priority by remember { mutableIntStateOf(1) }
    var note by remember { mutableStateOf<String?>(null) }
    var confirmCancel by remember { mutableStateOf<String?>(null) }

    LazyColumn(
        contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 4.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MetricTile(tr("Running", "تعمل"), "${SampleData.tasks.count { it.state == TaskState.RUNNING }}", null, Modifier.weight(1f))
                MetricTile(tr("Waiting", "معلّقة"), "${SampleData.tasks.count { it.state == TaskState.WAITING }}", null, Modifier.weight(1f))
                MetricTile(tr("Failed", "فشلت"), "${SampleData.tasks.count { it.state == TaskState.FAILED }}", null, Modifier.weight(1f))
            }
        }
        item {
            NotConnectedNote(
                tr("Tasks are UI previews. Creating or cancelling a task needs your backend (/api/v1/tasks).",
                    "المهام معاينة واجهة. إنشاء أو إلغاء مهمة يحتاج خلفيتك (/api/v1/tasks).")
            )
        }
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(tr("Task overview", "نظرة على المهام"), Modifier.weight(1f),
                    style = MaterialTheme.typography.titleMedium, color = GervizColors.TextPrimary)
                GervizOutlinedButton(
                    if (showCreate) tr("Close", "إغلاق") else tr("New task", "مهمة جديدة"),
                    { showCreate = !showCreate },
                    icon = if (showCreate) null else Icons.Filled.Add
                )
            }
        }
        if (showCreate) {
            item {
                GervizCard(Modifier.fillMaxWidth(), accent = true) {
                    GervizTextField(title, { title = it }, tr("What should an agent do?", "ما الذي يفعله الوكيل؟"))
                    Spacer(Modifier.height(10.dp))
                    Text(tr("Assign to", "إسناد إلى"), style = MaterialTheme.typography.labelMedium, color = GervizColors.TextSecondary)
                    LazyRow(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(AgentCatalog.agents.take(8)) { a ->
                            val active = agentId == a.id
                            Box(
                                Modifier.clip(RoundedCornerShape(GervizRadius.Pill))
                                    .background(if (active) GervizColors.CopperPrimary.copy(alpha = 0.25f) else GervizColors.SurfaceElevated)
                                    .border(1.dp, if (active) GervizColors.CopperPrimary else GervizColors.BorderSubtle,
                                        RoundedCornerShape(GervizRadius.Pill))
                                    .clickable { agentId = a.id }
                                    .padding(horizontal = 12.dp, vertical = 7.dp)
                            ) { Text(a.name, style = MaterialTheme.typography.labelMedium,
                                color = if (active) GervizColors.GoldHighlight else GervizColors.TextMuted) }
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    Text(tr("Priority", "الأولوية"), style = MaterialTheme.typography.labelMedium, color = GervizColors.TextSecondary)
                    Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Priority.entries.forEachIndexed { i, p ->
                            val active = priority == i
                            Box(
                                Modifier.clip(RoundedCornerShape(GervizRadius.Pill))
                                    .background(if (active) priorityColor(p).copy(alpha = 0.2f) else GervizColors.SurfaceElevated)
                                    .border(1.dp, if (active) priorityColor(p) else GervizColors.BorderSubtle, RoundedCornerShape(GervizRadius.Pill))
                                    .clickable { priority = i }
                                    .padding(horizontal = 12.dp, vertical = 7.dp)
                            ) { Text(priorityLabel(p), style = MaterialTheme.typography.labelMedium,
                                color = if (active) priorityColor(p) else GervizColors.TextMuted) }
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    GervizButton(tr("Create task", "إنشاء مهمة"), {
                        if (title.isBlank()) {
                            note = tr("Add a title first.", "أضف عنوانًا أولًا.")
                            return@GervizButton
                        }
                        val api = container.api()
                        if (api == null) {
                            note = tr("Task not created: no backend connected. Add your backend URL in Settings.",
                                "لم تُنشأ المهمة: لا خلفية موصولة. أضف رابط الخلفية في الإعدادات.")
                        } else {
                            scope.launch {
                                note = try {
                                    api.createTask(mapOf("title" to title, "agentId" to agentId, "priority" to priority.toString()))
                                    tr("Task created on your backend.", "تم إنشاء المهمة في خلفيتك.")
                                } catch (e: Exception) {
                                    tr("Error: ", "خطأ: ") + (e.message ?: "unknown")
                                }
                            }
                        }
                    }, Modifier.fillMaxWidth())
                    note?.let {
                        Text(it, color = GervizColors.Warning, style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(top = 8.dp))
                    }
                }
            }
        }
        items(SampleData.tasks) { t ->
            val open = expandedId == t.id
            GervizCard(Modifier.fillMaxWidth(), onClick = { expandedId = if (open) null else t.id }) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(8.dp).clip(CircleShape).background(stateColor(t.state)))
                    Spacer(Modifier.width(10.dp))
                    Column(Modifier.weight(1f)) {
                        Text(t.title.of(lang), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary,
                            maxLines = 2, overflow = TextOverflow.Ellipsis)
                        Text("${AgentCatalog.find(t.agentId)?.name ?: t.agentId} · ${t.meta.of(lang)}",
                            style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                    }
                    Spacer(Modifier.width(6.dp))
                    StatusPill(priorityLabel(t.priority), priorityColor(t.priority))
                    Icon(if (open) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore, contentDescription = null,
                        tint = GervizColors.TextMuted, modifier = Modifier.size(18.dp))
                }
                if (open) {
                    Spacer(Modifier.height(10.dp))
                    InfoRow(tr("State", "الحالة"), t.state.name, stateColor(t.state))
                    InfoRow(tr("Agent", "الوكيل"), AgentCatalog.find(t.agentId)?.name ?: t.agentId)
                    InfoRow(tr("Priority", "الأولوية"), priorityLabel(t.priority), priorityColor(t.priority))
                    Text(
                        tr("Execution timeline and logs come from the backend task record.",
                            "الجدول الزمني والسجلات تأتي من سجل المهمة في الخلفية."),
                        style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                        modifier = Modifier.padding(top = 6.dp)
                    )
                    Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        GervizOutlinedButton(tr("Cancel task", "إلغاء المهمة"), { confirmCancel = t.id }, Modifier.weight(1f))
                        GervizOutlinedButton(tr("View logs", "السجلات"), {
                            note = tr("Logs are shown in the development workspace when the backend is connected.",
                                "السجلات تظهر في مساحة التطوير عند توصيل الخلفية.")
                        }, Modifier.weight(1f))
                    }
                }
            }
        }
        item { Spacer(Modifier.height(20.dp)) }
    }

    confirmCancel?.let { id ->
        ConfirmDialog(
            title = tr("Cancel this task?", "إلغاء هذه المهمة؟"),
            message = tr("Cancelling stops the agent run. The backend performs the cancellation; this UI does not.",
                "الإلغاء يوقف تشغيل الوكيل. الخلفية تنفّذ الإلغاء؛ هذه الواجهة لا تنفّذه."),
            confirmLabel = tr("Cancel task", "إلغاء المهمة"),
            onConfirm = {
                confirmCancel = null
                note = tr("Not cancelled: no backend connected.", "لم تُلغَ: لا خلفية موصولة.")
            },
            onDismiss = { confirmCancel = null },
            danger = true
        )
    }
}

@Composable
private fun AutomationList(onOpenWorkflow: (String) -> Unit) {
    val lang = LocalLang.current
    var showBuilder by remember { mutableStateOf(false) }
    var triggerIdx by remember { mutableIntStateOf(0) }
    var actionIdx by remember { mutableIntStateOf(0) }
    var note by remember { mutableStateOf<String?>(null) }
    val triggers = listOf(
        tr("Schedule (cron)", "جدولة (cron)"), tr("Git push", "دفع Git"), tr("Webhook", "Webhook"),
        tr("Agent finished", "انتهاء وكيل"), tr("Manual", "يدوي")
    )
    val actions = listOf(
        tr("Run a task", "تشغيل مهمة"), tr("Notify me", "إشعار لي"), tr("Call an agent", "استدعاء وكيل"),
        tr("Open a change request", "فتح طلب تغيير"), tr("Send a message", "إرسال رسالة")
    )

    LazyColumn(
        contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 4.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        item {
            NotConnectedNote(
                tr("Workflows are previews. Creating or activating one needs the backend automation service.",
                    "سير العمل معاينة. إنشاؤه أو تفعيله يحتاج خدمة الأتمتة في الخلفية.")
            )
        }
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(tr("Workflows", "سير العمل"), Modifier.weight(1f),
                    style = MaterialTheme.typography.titleMedium, color = GervizColors.TextPrimary)
                GervizOutlinedButton(
                    if (showBuilder) tr("Close", "إغلاق") else tr("New workflow", "سير عمل جديد"),
                    { showBuilder = !showBuilder },
                    icon = if (showBuilder) null else Icons.Filled.Add
                )
            }
        }
        if (showBuilder) {
            item {
                GervizCard(Modifier.fillMaxWidth(), accent = true) {
                    Text(tr("Workflow builder (draft)", "منشئ سير العمل (مسودة)"),
                        style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                    Spacer(Modifier.height(10.dp))
                    Text(tr("Trigger", "المحفّز"), style = MaterialTheme.typography.labelMedium, color = GervizColors.TextSecondary)
                    LazyRow(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(triggers.size) { i ->
                            val active = i == triggerIdx
                            Box(
                                Modifier.clip(RoundedCornerShape(GervizRadius.Pill))
                                    .background(if (active) GervizColors.CopperPrimary.copy(alpha = 0.25f) else GervizColors.SurfaceElevated)
                                    .border(1.dp, if (active) GervizColors.CopperPrimary else GervizColors.BorderSubtle,
                                        RoundedCornerShape(GervizRadius.Pill))
                                    .clickable { triggerIdx = i }
                                    .padding(horizontal = 12.dp, vertical = 7.dp)
                            ) { Text(triggers[i], style = MaterialTheme.typography.labelMedium,
                                color = if (active) GervizColors.GoldHighlight else GervizColors.TextMuted) }
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    Text(tr("Action", "الإجراء"), style = MaterialTheme.typography.labelMedium, color = GervizColors.TextSecondary)
                    LazyRow(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(actions.size) { i ->
                            val active = i == actionIdx
                            Box(
                                Modifier.clip(RoundedCornerShape(GervizRadius.Pill))
                                    .background(if (active) GervizColors.CopperPrimary.copy(alpha = 0.25f) else GervizColors.SurfaceElevated)
                                    .border(1.dp, if (active) GervizColors.CopperPrimary else GervizColors.BorderSubtle,
                                        RoundedCornerShape(GervizRadius.Pill))
                                    .clickable { actionIdx = i }
                                    .padding(horizontal = 12.dp, vertical = 7.dp)
                            ) { Text(actions[i], style = MaterialTheme.typography.labelMedium,
                                color = if (active) GervizColors.GoldHighlight else GervizColors.TextMuted) }
                        }
                    }
                    Spacer(Modifier.height(12.dp))
                    Text(
                        tr("Draft: ${triggers[triggerIdx]} → ${actions[actionIdx]}", "مسودة: ${triggers[triggerIdx]} ← ${actions[actionIdx]}"),
                        style = MaterialTheme.typography.bodySmall, color = GervizColors.GoldHighlight
                    )
                    Spacer(Modifier.height(10.dp))
                    GervizButton(tr("Save workflow", "حفظ سير العمل"), {
                        note = tr("Not saved: activating a workflow requires the backend automation service.",
                            "لم يُحفظ: تفعيل سير العمل يحتاج خدمة الأتمتة في الخلفية.")
                    }, Modifier.fillMaxWidth())
                    note?.let {
                        Text(it, color = GervizColors.Warning, style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(top = 8.dp))
                    }
                }
            }
        }
        items(SampleData.workflows) { w ->
            GervizCard(Modifier.fillMaxWidth(), onClick = { onOpenWorkflow(w.id) }) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Schedule, contentDescription = null, tint = GervizColors.CopperPrimary, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(w.name.of(lang), Modifier.weight(1f), style = MaterialTheme.typography.titleSmall,
                        color = GervizColors.TextPrimary)
                    StatusPill(
                        if (w.active) tr("Active", "نشط") else tr("Paused", "متوقف"),
                        if (w.active) GervizColors.Success else GervizColors.TextMuted
                    )
                }
                Text(w.trigger.of(lang), style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary,
                    modifier = Modifier.padding(top = 4.dp))
                Text(w.action.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                Text(tr("${w.runs} runs", "${w.runs} تشغيل"), style = MaterialTheme.typography.labelSmall,
                    color = GervizColors.TextMuted, modifier = Modifier.padding(top = 4.dp))
            }
        }
        item { Spacer(Modifier.height(20.dp)) }
    }
}

@Composable
fun WorkflowDetailScreen(container: AppContainer, id: String, onBack: () -> Unit) {
    val lang = LocalLang.current
    val w = SampleData.workflows.firstOrNull { it.id == id }
    var active by remember { mutableStateOf(w?.active ?: false) }
    var note by remember { mutableStateOf<String?>(null) }
    var confirmDelete by remember { mutableStateOf(false) }
    if (w == null) {
        Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
            GervizTopBar(tr("Workflow", "سير العمل"), onBack = onBack)
        }
        return
    }
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(title = w.name.of(lang), subtitle = tr("Automation workflow", "سير عمل آلي"), onBack = onBack)
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                GervizCard(Modifier.fillMaxWidth()) {
                    ToggleRow(
                        title = tr("Active", "نشط"),
                        subtitle = tr("Paused workflows do not run.", "سير العمل المتوقف لا يعمل."),
                        checked = active,
                        onCheckedChange = {
                            active = it
                            note = tr("Changed locally only. The backend owns the real schedule.",
                                "التغيير محلي فقط. الخلفية تملك الجدولة الحقيقية.")
                        }
                    )
                }
            }
            item {
                SectionHeader(tr("Steps", "الخطوات"))
                GervizCard(Modifier.fillMaxWidth()) {
                    StepLine("1", tr("Trigger", "المحفّز"), w.trigger.of(lang))
                    StepLine("2", tr("Action", "الإجراء"), w.action.of(lang))
                    StepLine("3", tr("Notify", "إشعار"), tr("Tell me the outcome", "أخبرني بالنتيجة"))
                }
            }
            item {
                SectionHeader(tr("Failure handling", "التعامل مع الفشل"))
                GervizCard(Modifier.fillMaxWidth()) {
                    InfoRow(tr("Retries", "إعادة المحاولة"), tr("3 attempts, exponential", "3 محاولات، تصاعدية"))
                    InfoRow(tr("On failure", "عند الفشل"), tr("Notify + pause", "إشعار + إيقاف"))
                    InfoRow(tr("Owner", "المسؤول"), tr("You", "أنت"))
                }
            }
            item { SectionHeader(tr("Execution log", "سجل التشغيل"), action = { PreviewChip() }) }
            items(SampleData.activity.take(3)) { a ->
                GervizCard(Modifier.fillMaxWidth()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(a.time.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                            modifier = Modifier.width(54.dp))
                        Text(a.title.of(lang), Modifier.weight(1f), style = MaterialTheme.typography.bodySmall,
                            color = GervizColors.TextPrimary)
                        StatusPill(
                            if (a.ok) tr("ok", "سليم") else tr("failed", "فشل"),
                            if (a.ok) GervizColors.Success else GervizColors.Error
                        )
                    }
                }
            }
            note?.let { item { NotConnectedNote(it) } }
            item {
                GervizOutlinedButton(tr("Delete workflow", "حذف سير العمل"), { confirmDelete = true }, Modifier.fillMaxWidth())
            }
            item { Spacer(Modifier.height(20.dp)) }
        }
    }
    if (confirmDelete) {
        ConfirmDialog(
            title = tr("Delete this workflow?", "حذف سير العمل؟"),
            message = tr("Deleting stops future runs. The backend performs the deletion; this UI does not.",
                "الحذف يوقف التشغيل القادم. الخلفية تنفّذ الحذف؛ هذه الواجهة لا تنفّذه."),
            confirmLabel = tr("Delete", "حذف"),
            onConfirm = {
                confirmDelete = false
                note = tr("Not deleted: no backend connected.", "لم يُحذف: لا خلفية موصولة.")
            },
            onDismiss = { confirmDelete = false },
            danger = true
        )
    }
}

@Composable
private fun StepLine(index: String, label: String, detail: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier.size(24.dp).clip(CircleShape).background(GervizColors.SurfaceElevated),
            contentAlignment = Alignment.Center
        ) { Text(index, style = MaterialTheme.typography.labelSmall, color = GervizColors.GoldHighlight) }
        Spacer(Modifier.width(10.dp))
        Column {
            Text(label, style = MaterialTheme.typography.labelMedium, color = GervizColors.TextSecondary)
            Text(detail, style = MaterialTheme.typography.bodyMedium, color = GervizColors.TextPrimary)
        }
    }
}
