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
import androidx.compose.material.icons.filled.ArrowForward
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.AgentCatalog
import com.gerviz.app.core.data.AgentInfo
import com.gerviz.app.core.data.AgentStatus
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.data.Department
import com.gerviz.app.core.data.SampleData
import com.gerviz.app.core.designsystem.ConfirmDialog
import com.gerviz.app.core.designsystem.GervizCard
import com.gerviz.app.core.designsystem.GervizColors
import com.gerviz.app.core.designsystem.GervizOrb
import com.gerviz.app.core.designsystem.GervizOutlinedButton
import com.gerviz.app.core.designsystem.GervizRadius
import com.gerviz.app.core.designsystem.GervizSpacing
import com.gerviz.app.core.designsystem.GervizTextField
import com.gerviz.app.core.designsystem.GervizTopBar
import com.gerviz.app.core.designsystem.InfoRow
import com.gerviz.app.core.designsystem.MetricTile
import com.gerviz.app.core.designsystem.NotConnectedNote
import com.gerviz.app.core.designsystem.OrbState
import com.gerviz.app.core.designsystem.PreviewChip
import com.gerviz.app.core.designsystem.SegmentedTabs
import com.gerviz.app.core.designsystem.SearchField
import com.gerviz.app.core.designsystem.SectionHeader
import com.gerviz.app.core.designsystem.StatusPill
import com.gerviz.app.core.designsystem.ToggleRow
import com.gerviz.app.core.i18n.LocalLang
import com.gerviz.app.core.i18n.tr

fun statusColor(status: AgentStatus): Color = when (status) {
    AgentStatus.WORKING -> GervizColors.GoldAccent
    AgentStatus.IDLE -> GervizColors.Success
    AgentStatus.REVIEW -> GervizColors.Warning
    AgentStatus.BLOCKED -> GervizColors.Error
    AgentStatus.OFFLINE -> GervizColors.TextMuted
}

fun statusOrb(status: AgentStatus): OrbState = when (status) {
    AgentStatus.WORKING -> OrbState.EXECUTING
    AgentStatus.IDLE -> OrbState.IDLE
    AgentStatus.REVIEW -> OrbState.THINKING
    AgentStatus.BLOCKED -> OrbState.ERROR
    AgentStatus.OFFLINE -> OrbState.OFFLINE
}

/**
 * Agent Center (brief 5E): 40 agents, 20 departments, collapsed by default so the
 * directory never becomes a crowded wall of cards.
 */
@Composable
fun AgentsScreen(container: AppContainer, onOpen: (String) -> Unit) {
    val lang = LocalLang.current
    var query by remember { mutableStateOf("") }
    var statusFilter by remember { mutableIntStateOf(0) }
    var expanded by remember { mutableStateOf(setOf(Department.CORE_INTELLIGENCE)) }
    val filters = listOf(
        tr("All", "الكل"), tr("Working", "يعمل"), tr("Review", "مراجعة"), tr("Idle", "متاح"), tr("Offline", "غير متصل")
    )
    val filtered = AgentCatalog.search(query).filter {
        when (statusFilter) {
            1 -> it.status == AgentStatus.WORKING
            2 -> it.status == AgentStatus.REVIEW
            3 -> it.status == AgentStatus.IDLE
            4 -> it.status == AgentStatus.OFFLINE || it.status == AgentStatus.BLOCKED
            else -> true
        }
    }

    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(
            title = tr("Agent Center", "مركز الوكلاء"),
            subtitle = tr("40 agents · 20 departments", "40 وكيلًا · 20 قسمًا")
        )
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MetricTile(tr("Agents", "الوكلاء"), "40", tr("two per department", "اثنان لكل قسم"), Modifier.weight(1f))
                    MetricTile(tr("Working now", "يعمل الآن"), "${AgentCatalog.count(AgentStatus.WORKING)}",
                        tr("live from backend", "حي من الخلفية"), Modifier.weight(1f))
                    MetricTile(tr("In review", "في المراجعة"), "${AgentCatalog.count(AgentStatus.REVIEW)}",
                        tr("needs approval", "يحتاج موافقة"), Modifier.weight(1f))
                }
            }
            item { SearchField(query, { query = it }, tr("Search agents, departments, capabilities…", "ابحث في الوكلاء أو الأقسام أو القدرات…")) }
            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(filters.size) { i ->
                        val active = i == statusFilter
                        Box(
                            Modifier.clip(RoundedCornerShape(GervizRadius.Pill))
                                .background(if (active) GervizColors.GoldAccent.copy(alpha = 0.16f) else GervizColors.SurfacePrimary)
                                .border(1.dp, if (active) GervizColors.GoldAccent.copy(alpha = 0.5f) else GervizColors.BorderSubtle,
                                    RoundedCornerShape(GervizRadius.Pill))
                                .clickable { statusFilter = i }
                                .padding(horizontal = 14.dp, vertical = 8.dp)
                        ) {
                            Text(filters[i], style = MaterialTheme.typography.labelMedium,
                                color = if (active) GervizColors.GoldHighlight else GervizColors.TextMuted)
                        }
                    }
                }
            }
            item {
                NotConnectedNote(
                    tr("Status and configuration are UI previews. Live status comes from /api/v1/agents/status and /agents/departments once your backend is connected.",
                        "الحالة والإعدادات معاينة واجهة. الحالة الحقيقية تأتي من /api/v1/agents/status و/agents/departments بعد توصيل خلفيتك.")
                )
            }
            AgentCatalog.byDepartment().forEach { (dep, agents) ->
                val visible = agents.filter { filtered.contains(it) }
                if (visible.isNotEmpty()) {
                    item(key = "dep-${dep.name}") {
                        val open = expanded.contains(dep)
                        Row(
                            Modifier.fillMaxWidth()
                                .clip(RoundedCornerShape(GervizRadius.Panel))
                                .clickable {
                                    expanded = if (open) expanded - dep else expanded + dep
                                }
                                .padding(vertical = 12.dp, horizontal = 4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                Modifier.size(30.dp).clip(RoundedCornerShape(9.dp)).background(GervizColors.SurfaceElevated),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Filled.Groups, contentDescription = null, tint = GervizColors.CopperPrimary,
                                    modifier = Modifier.size(16.dp))
                            }
                            Spacer(Modifier.width(10.dp))
                            Column(Modifier.weight(1f)) {
                                Text(dep.title(lang), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                                Text(
                                    tr("${visible.size} agents", "${visible.size} وكيل"),
                                    style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted
                                )
                            }
                            Icon(
                                if (open) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                                contentDescription = null, tint = GervizColors.TextMuted
                            )
                        }
                    }
                    if (expanded.contains(dep)) {
                        items(visible, key = { it.id }) { agent ->
                            AgentRow(agent) { onOpen(agent.id) }
                        }
                    }
                }
            }
            item { Spacer(Modifier.height(16.dp)) }
        }
    }
}

@Composable
private fun AgentRow(agent: AgentInfo, onClick: () -> Unit) {
    val lang = LocalLang.current
    GervizCard(Modifier.fillMaxWidth(), onClick = onClick) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(36.dp).clip(CircleShape).background(GervizColors.SurfaceElevated), contentAlignment = Alignment.Center) {
                Text(agent.name.take(2), style = MaterialTheme.typography.labelMedium, color = GervizColors.GoldHighlight)
            }
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(agent.name, style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                    Spacer(Modifier.width(6.dp))
                    Text(agent.id, style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                }
                Text(
                    if (lang.code == "ar") agent.roleAr else agent.roleEn,
                    style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary,
                    maxLines = 1, overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(Modifier.width(8.dp))
            StatusPill(agent.status.label(lang), statusColor(agent.status))
        }
    }
}

@Composable
fun AgentDetailScreen(container: AppContainer, agentId: String, onBack: () -> Unit, onAssign: () -> Unit) {
    val lang = LocalLang.current
    val agent = AgentCatalog.find(agentId)
    var tab by remember { mutableIntStateOf(0) }
    var showAssign by remember { mutableStateOf(false) }
    var taskText by remember { mutableStateOf("") }
    var assignNote by remember { mutableStateOf<String?>(null) }
    val tabs = listOf(
        tr("Overview", "نظرة"), tr("Capabilities", "القدرات"), tr("Activity", "النشاط"),
        tr("Permissions", "الصلاحيات"), tr("History", "السجل")
    )

    if (agent == null) {
        Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
            GervizTopBar(tr("Agent", "الوكيل"), onBack = onBack)
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text(tr("Unknown agent.", "وكيل غير معروف."), color = GervizColors.TextSecondary)
            }
        }
        return
    }

    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(title = agent.name, subtitle = "${agent.id} · ${agent.department.title(lang)}", onBack = onBack)
        Column(Modifier.padding(horizontal = GervizSpacing.Screen)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                GervizOrb(statusOrb(agent.status), Modifier.size(64.dp))
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    StatusPill(agent.status.label(lang), statusColor(agent.status))
                    Spacer(Modifier.height(4.dp))
                    Text(
                        if (lang.code == "ar") agent.roleAr else agent.roleEn,
                        style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
                    )
                }
            }
            Spacer(Modifier.height(10.dp))
            SegmentedTabs(tabs, tab, { tab = it })
            Spacer(Modifier.height(10.dp))
        }
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 4.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            when (tab) {
                0 -> {
                    item {
                        GervizCard(Modifier.fillMaxWidth()) {
                            InfoRow(tr("Department", "القسم"), agent.department.title(lang))
                            InfoRow(tr("Agent ID", "معرّف الوكيل"), agent.id)
                            InfoRow(tr("Status", "الحالة"), agent.status.label(lang), statusColor(agent.status))
                            InfoRow(tr("Model", "النموذج"), agent.model)
                        }
                    }
                    item {
                        SectionHeader(tr("Performance", "الأداء"), action = { PreviewChip() })
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            MetricTile(tr("Tasks", "المهام"), "${18 + agent.id.takeLast(2).toInt()}", null, Modifier.weight(1f))
                            MetricTile(tr("Success", "النجاح"), "${88 + agent.id.takeLast(1).toInt()}%", null, Modifier.weight(1f))
                            MetricTile(tr("Avg run", "متوسط الزمن"), "${2 + agent.id.takeLast(1).toInt()}m", null, Modifier.weight(1f))
                        }
                        Text(
                            tr("Preview metrics. Real performance is computed by the backend.", "مؤشرات معاينة. الأداء الحقيقي تحسبه الخلفية."),
                            style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                            modifier = Modifier.padding(top = 6.dp)
                        )
                    }
                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            com.gerviz.app.core.designsystem.GervizButton(
                                tr("Assign task", "إسناد مهمة"), { showAssign = true }, Modifier.weight(1f)
                            )
                            GervizOutlinedButton(tr("Open tasks", "المهام"), onAssign, Modifier.weight(1f))
                        }
                    }
                    item {
                        SectionHeader(tr("Collaborates with", "يتعاون مع"))
                        val peers = AgentCatalog.agents.filter { it.department == agent.department && it.id != agent.id }
                        peers.forEach { p ->
                            GervizCard(Modifier.fillMaxWidth()) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(p.name, Modifier.weight(1f), style = MaterialTheme.typography.titleSmall,
                                        color = GervizColors.TextPrimary)
                                    StatusPill(p.status.label(lang), statusColor(p.status))
                                }
                            }
                        }
                    }
                }
                1 -> {
                    item {
                        NotConnectedNote(
                            tr("Capabilities are declared in this UI build. Enabling or disabling them is backend configuration.",
                                "القدرات معرّفة في بناء الواجهة ده. تشغيلها أو إيقافها إعداد في الخلفية.")
                        )
                    }
                    items(agent.capabilities) { cap ->
                        GervizCard(Modifier.fillMaxWidth()) {
                            Text(cap, style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                            Text(tr("Available to this agent", "متاحة لهذا الوكيل"),
                                style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                        }
                    }
                }
                2 -> {
                    item { PreviewChip(tr("Preview activity", "نشاط معاينة")) }
                    items(SampleData.activity) { a ->
                        GervizCard(Modifier.fillMaxWidth()) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Box(
                                    Modifier.size(7.dp).clip(CircleShape)
                                        .background(if (a.ok) GervizColors.Success else GervizColors.Error)
                                )
                                Spacer(Modifier.width(10.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(a.title.of(lang), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                                    Text(a.detail.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                                }
                                Text(a.time.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                            }
                        }
                    }
                }
                3 -> {
                    item {
                        NotConnectedNote(
                            tr("Permission changes are enforced by the backend and are not editable from this UI build.",
                                "تغييرات الصلاحيات تنفّذها الخلفية ولا يمكن تعديلها من بناء الواجهة ده.")
                        )
                    }
                    items(agent.permissions) { perm ->
                        GervizCard(Modifier.fillMaxWidth()) {
                            ToggleRow(title = perm, subtitle = tr("Granted to this agent", "ممنوحة لهذا الوكيل"),
                                checked = true, enabled = false, onCheckedChange = {})
                        }
                    }
                    item {
                        SectionHeader(tr("Safety rules", "قواعد السلامة"))
                        GervizCard(Modifier.fillMaxWidth()) {
                            Text(
                                tr("Destructive operations always require your confirmation. Deployment and file deletion are gated.",
                                    "العمليات المدمّرة تحتاج تأكيدك دائمًا. النشر وحذف الملفات مقيّدان."),
                                style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
                            )
                        }
                    }
                }
                else -> {
                    item { PreviewChip(tr("Preview history", "سجل معاينة")) }
                    items(SampleData.buildHistory) { b ->
                        GervizCard(Modifier.fillMaxWidth()) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(b.label.of(lang), Modifier.weight(1f), style = MaterialTheme.typography.titleSmall,
                                    color = GervizColors.TextPrimary)
                                StatusPill(b.state.of(lang), if (b.ok) GervizColors.Success else GervizColors.Error)
                            }
                            Text(b.time.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                        }
                    }
                }
            }
            item { Spacer(Modifier.height(20.dp)) }
        }
    }

    if (showAssign) {
        ConfirmDialog(
            title = tr("Assign task to ${agent.name}", "إسناد مهمة إلى ${agent.name}"),
            message = tr("Task assignment is sent to /api/v1/agents/route. With no backend configured, nothing is sent — this dialog shows the flow only.",
                "إسناد المهمة يُرسَل إلى /api/v1/agents/route. بدون خلفية مضبوطة لا يُرسَل شيء — النافذة دي بتوضح المسار فقط."),
            confirmLabel = tr("Close", "إغلاق"),
            onConfirm = { showAssign = false },
            onDismiss = { showAssign = false }
        )
    }
}
