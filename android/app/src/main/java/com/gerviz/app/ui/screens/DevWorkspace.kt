package com.gerviz.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Rocket
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Terminal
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
import androidx.compose.ui.unit.sp
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.data.Priority
import com.gerviz.app.core.data.SampleData
import com.gerviz.app.core.designsystem.ConfirmDialog
import com.gerviz.app.core.designsystem.GervizButton
import com.gerviz.app.core.designsystem.GervizCard
import com.gerviz.app.core.designsystem.GervizCodeTextStyle
import com.gerviz.app.core.designsystem.GervizColors
import com.gerviz.app.core.designsystem.GervizOutlinedButton
import com.gerviz.app.core.designsystem.GervizRadius
import com.gerviz.app.core.designsystem.GervizSpacing
import com.gerviz.app.core.designsystem.GervizTopBar
import com.gerviz.app.core.designsystem.InfoRow
import com.gerviz.app.core.designsystem.MetricTile
import com.gerviz.app.core.designsystem.NotConnectedNote
import com.gerviz.app.core.designsystem.PreviewChip
import com.gerviz.app.core.designsystem.SectionHeader
import com.gerviz.app.core.designsystem.SegmentedTabs
import com.gerviz.app.core.designsystem.StatusPill
import com.gerviz.app.core.i18n.LocalLang
import com.gerviz.app.core.i18n.tr

/** Development workspace (brief 5F): read-only UI over the backend's authorised workflows. */
@Composable
fun DevWorkspaceScreen(container: AppContainer, onOpenProject: (String) -> Unit, onBack: (() -> Unit)? = null) {
    val lang = LocalLang.current
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(
            title = tr("Development workspace", "مساحة التطوير"),
            subtitle = tr("Authorised changes only — nothing deploys silently", "تغييرات بصلاحيات فقط — لا نشر صامت"),
            onBack = onBack
        )
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                GervizCard(Modifier.fillMaxWidth(), accent = true) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Filled.Security, contentDescription = null, tint = GervizColors.GoldAccent, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(tr("Safety rules", "قواعد السلامة"), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                    }
                    Text(
                        tr("Destructive operations require confirmation. Changes are previewed before they apply. Development and production are separate, and deployment needs your approval.",
                            "العمليات المدمّرة تحتاج تأكيدًا. التغييرات تُعرض قبل التطبيق. التطوير والإنتاج منفصلان، والنشر يحتاج موافقتك."),
                        style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary,
                        modifier = Modifier.padding(top = 6.dp)
                    )
                }
            }
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MetricTile(tr("Build", "البناء"), tr("Passing", "ناجح"), tr("assembleDebug", "assembleDebug"), Modifier.weight(1f))
                    MetricTile(tr("Deploy", "النشر"), tr("Blocked", "موقوف"), tr("needs approval", "يحتاج موافقة"), Modifier.weight(1f))
                    MetricTile(tr("Changes", "التغييرات"), "${SampleData.pendingChanges.size}", tr("awaiting review", "بانتظار المراجعة"), Modifier.weight(1f))
                }
            }
            item {
                NotConnectedNote(
                    tr("This workspace is UI only. Project files, terminal output and build logs come from your backend; nothing here runs commands on this device.",
                        "المساحة دي واجهة فقط. ملفات المشروع ومخرجات الطرفية وسجلات البناء تأتي من خلفيتك؛ لا شيء هنا ينفّذ أوامر على الجهاز.")
                )
            }
            item { SectionHeader(tr("Projects", "المشاريع")) }
            items(SampleData.projects) { p ->
                GervizCard(Modifier.fillMaxWidth(), onClick = { onOpenProject(p.id) }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(34.dp).clip(RoundedCornerShape(10.dp)).background(GervizColors.SurfaceElevated),
                            contentAlignment = Alignment.Center) {
                            Icon(Icons.Filled.Folder, contentDescription = null, tint = GervizColors.CopperPrimary, modifier = Modifier.size(17.dp))
                        }
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text(p.name, style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                            Text(p.desc.of(lang), style = MaterialTheme.typography.bodySmall, color = GervizColors.TextMuted,
                                maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text("${p.branch} · ${p.files} ${tr("files", "ملف")}", style = MaterialTheme.typography.labelSmall,
                                color = GervizColors.TextMuted)
                        }
                        StatusPill(p.state.of(lang), GervizColors.Success)
                    }
                }
            }
            item { SectionHeader(tr("Recent builds", "أحدث البنّاءات"), action = { PreviewChip() }) }
            items(SampleData.buildHistory) { b ->
                GervizCard(Modifier.fillMaxWidth()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(b.label.of(lang), Modifier.weight(1f), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                        StatusPill(b.state.of(lang), if (b.ok) GervizColors.Success else GervizColors.Error)
                    }
                    Text(b.time.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                }
            }
            item { Spacer(Modifier.height(20.dp)) }
        }
    }
}

@Composable
fun DevProjectScreen(container: AppContainer, projectId: String, onBack: () -> Unit) {
    val lang = LocalLang.current
    val project = SampleData.projects.firstOrNull { it.id == projectId }
    var tab by remember { mutableIntStateOf(0) }
    var selectedFile by remember { mutableStateOf("app/src/main/java/com/gerviz/app/ui/screens/AgentCenter.kt") }
    var confirmBuild by remember { mutableStateOf(false) }
    var confirmRollback by remember { mutableStateOf<String?>(null) }
    var confirmApprove by remember { mutableStateOf<String?>(null) }
    var lastAction by remember { mutableStateOf<String?>(null) }
    val tabs = listOf(
        tr("Explorer", "المستكشف"), tr("Code", "الكود"), tr("Terminal", "الطرفية"),
        tr("Logs", "السجلات"), tr("Build", "البناء"), tr("Changes", "التغييرات")
    )

    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(
            title = project?.name ?: tr("Project", "مشروع"),
            subtitle = project?.let { "${it.branch} · ${it.files} ${tr("files", "ملف")}" },
            onBack = onBack
        )
        Column(Modifier.padding(horizontal = GervizSpacing.Screen)) {
            SegmentedTabs(tabs, tab, { tab = it })
            Spacer(Modifier.height(10.dp))
        }
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 4.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            item {
                NotConnectedNote(
                    tr("UI only: files, code, terminal and logs are previews. A real editor/terminal must be served by your backend sandbox.",
                        "واجهة فقط: الملفات والكود والطرفية والسجلات معاينة. المحرر والطرفية الحقيقيان يجب أن يوفرهما ساندبوكس خلفيتك.")
                )
            }
            when (tab) {
                0 -> items(SampleData.repoTree) { node ->
                    Row(
                        Modifier.fillMaxWidth()
                            .clickable {
                                if (!node.dir) {
                                    selectedFile = node.path
                                    tab = 1
                                }
                            }
                            .padding(start = (node.depth * 12).dp, top = 8.dp, bottom = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            if (node.dir) Icons.Filled.Folder else Icons.Filled.Code,
                            contentDescription = null,
                            tint = if (node.dir) GervizColors.CopperPrimary else GervizColors.TextMuted,
                            modifier = Modifier.size(15.dp)
                        )
                        Spacer(Modifier.width(8.dp))
                        Column(Modifier.weight(1f)) {
                            Text(node.name, style = MaterialTheme.typography.bodyMedium, color = GervizColors.TextPrimary)
                            node.note?.let {
                                Text(it.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                            }
                        }
                    }
                }
                1 -> {
                    item {
                        GervizCard(Modifier.fillMaxWidth()) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(selectedFile, Modifier.weight(1f), style = MaterialTheme.typography.labelSmall,
                                    color = GervizColors.GoldHighlight, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                PreviewChip()
                            }
                            Spacer(Modifier.height(8.dp))
                            Column(
                                Modifier.fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(GervizColors.BackgroundPrimary)
                                    .horizontalScroll(rememberScrollState())
                                    .padding(10.dp)
                            ) {
                                SampleData.codeSample.forEachIndexed { i, line ->
                                    Row {
                                        Text(
                                            "${i + 1}".padStart(2),
                                            style = GervizCodeTextStyle,
                                            color = GervizColors.TextMuted,
                                            modifier = Modifier.width(26.dp)
                                        )
                                        Text(line, style = GervizCodeTextStyle, color = GervizColors.TextPrimary)
                                    }
                                }
                            }
                            Text(
                                tr("Read-only preview. Editing is done by coding agents and applied through an approved change.",
                                    "معاينة للقراءة فقط. التعديل يقوم به وكلاء البرمجة ويُطبّق عبر تغيير معتمد."),
                                style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                                modifier = Modifier.padding(top = 8.dp)
                            )
                        }
                    }
                }
                2 -> {
                    item {
                        GervizCard(Modifier.fillMaxWidth()) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Filled.Terminal, contentDescription = null, tint = GervizColors.GoldAccent, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(8.dp))
                                Text(tr("Terminal (preview)", "الطرفية (معاينة)"), Modifier.weight(1f),
                                    style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                                PreviewChip()
                            }
                            Spacer(Modifier.height(8.dp))
                            Column(
                                Modifier.fillMaxWidth().clip(RoundedCornerShape(10.dp))
                                    .background(Color(0xFF0A0806)).padding(10.dp)
                            ) {
                                SampleData.terminalSample.forEach { line ->
                                    Text(
                                        line,
                                        style = GervizCodeTextStyle,
                                        color = when {
                                            line.startsWith("BUILD SUCCESSFUL") -> GervizColors.Success
                                            line.startsWith("w:") -> GervizColors.Warning
                                            line.startsWith("$") -> GervizColors.GoldHighlight
                                            else -> GervizColors.TextSecondary
                                        }
                                    )
                                }
                            }
                            Text(
                                tr("Commands run in the backend sandbox only. This app never executes shell commands.",
                                    "الأوامر تُنفّذ في ساندبوكس الخلفية فقط. التطبيق لا ينفّذ أوامر شل."),
                                style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                                modifier = Modifier.padding(top = 8.dp)
                            )
                        }
                    }
                }
                3 -> items(SampleData.activity) { a ->
                    GervizCard(Modifier.fillMaxWidth()) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(a.time.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                                modifier = Modifier.width(54.dp))
                            Column(Modifier.weight(1f)) {
                                Text(a.title.of(lang), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                                Text(a.detail.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                            }
                            StatusPill(
                                if (a.ok) tr("ok", "سليم") else tr("error", "خطأ"),
                                if (a.ok) GervizColors.Success else GervizColors.Error
                            )
                        }
                    }
                }
                4 -> {
                    item {
                        GervizCard(Modifier.fillMaxWidth()) {
                            InfoRow(tr("Environment", "البيئة"), tr("Development", "التطوير"))
                            InfoRow(tr("Production", "الإنتاج"), tr("Separate · deploy blocked", "منفصل · النشر موقوف"), GervizColors.Warning)
                            InfoRow(tr("Last build", "آخر بناء"), tr("Success · 2m 14s", "ناجح · 2د 14ث"), GervizColors.Success)
                        }
                    }
                    item {
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            GervizButton(tr("Run build", "تشغيل البناء"), { confirmBuild = true }, Modifier.weight(1f))
                            GervizOutlinedButton(tr("Deploy", "نشر"), {
                                lastAction = tr("Deployment requires backend approval and is not wired in this UI build.",
                                    "النشر يحتاج موافقة الخلفية وغير موصول في بناء الواجهة ده.")
                            }, Modifier.weight(1f), icon = Icons.Filled.Rocket)
                        }
                    }
                    item { SectionHeader(tr("Version history", "سجل الإصدارات")) }
                    items(SampleData.buildHistory) { b ->
                        GervizCard(Modifier.fillMaxWidth()) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text(b.label.of(lang), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                                    Text(b.time.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                                }
                                GervizOutlinedButton(tr("Rollback", "رجوع"), { confirmRollback = b.id })
                            }
                        }
                    }
                    lastAction?.let {
                        item { NotConnectedNote(it) }
                    }
                }
                else -> {
                    item {
                        Text(
                            tr("Every change is previewed before it applies. Approving here sends the decision to your backend.",
                                "كل تغيير يُعرض قبل التطبيق. الموافقة هنا ترسل القرار لخلفيتك."),
                            style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
                        )
                    }
                    items(SampleData.pendingChanges) { c ->
                        GervizCard(Modifier.fillMaxWidth()) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(c.title.of(lang), Modifier.weight(1f), style = MaterialTheme.typography.titleSmall,
                                    color = GervizColors.TextPrimary)
                                StatusPill(
                                    when (c.risk) {
                                        Priority.HIGH, Priority.CRITICAL -> tr("high risk", "خطورة عالية")
                                        Priority.MEDIUM -> tr("medium", "متوسطة")
                                        Priority.LOW -> tr("low", "منخفضة")
                                    },
                                    when (c.risk) {
                                        Priority.HIGH, Priority.CRITICAL -> GervizColors.Error
                                        Priority.MEDIUM -> GervizColors.Warning
                                        Priority.LOW -> GervizColors.TextMuted
                                    }
                                )
                            }
                            Text(c.summary.of(lang), style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary,
                                modifier = Modifier.padding(top = 6.dp))
                            Text("${c.files} ${tr("files changed", "ملفات متغيرة")}", style = MaterialTheme.typography.labelSmall,
                                color = GervizColors.TextMuted, modifier = Modifier.padding(top = 4.dp))
                            Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                GervizButton(tr("Approve", "موافقة"), { confirmApprove = c.id }, Modifier.weight(1f))
                                GervizOutlinedButton(tr("Reject", "رفض"), {
                                    lastAction = tr("Rejected locally. Sending the rejection to the backend is not wired.",
                                        "تم الرفض محليًا. إرسال الرفض للخلفية غير موصول.")
                                }, Modifier.weight(1f), icon = Icons.Filled.Close)
                            }
                        }
                    }
                    lastAction?.let { item { NotConnectedNote(it) } }
                }
            }
            item { Spacer(Modifier.height(20.dp)) }
        }
    }

    if (confirmBuild) {
        ConfirmDialog(
            title = tr("Run assembleDebug?", "تشغيل assembleDebug؟"),
            message = tr("The build runs in the backend sandbox, not on this phone. This UI build has no backend, so nothing will start.",
                "البناء يعمل في ساندبوكس الخلفية وليس على الهاتف. بناء الواجهة ده بدون خلفية، فلن يبدأ شيء."),
            confirmLabel = tr("Run", "تشغيل"),
            onConfirm = {
                confirmBuild = false
                lastAction = tr("No build started: backend is not connected.", "لم يبدأ أي بناء: الخلفية غير موصولة.")
            },
            onDismiss = { confirmBuild = false }
        )
    }
    confirmRollback?.let { id ->
        ConfirmDialog(
            title = tr("Roll back to this build?", "الرجوع إلى هذا البناء؟"),
            message = tr("Rollback is a destructive operation and needs your explicit approval. It is applied by the backend; this UI does not perform it.",
                "الرجوع عملية مدمّرة وتحتاج موافقتك الصريحة. تطبقها الخلفية؛ هذه الواجهة لا تنفّذها."),
            confirmLabel = tr("Roll back", "رجوع"),
            onConfirm = {
                confirmRollback = null
                lastAction = tr("Rollback requested in the UI. No backend is connected, so nothing changed.",
                    "تم طلب الرجوع في الواجهة. لا خلفية موصولة، فلم يتغيّر شيء.")
            },
            onDismiss = { confirmRollback = null },
            danger = true
        )
    }
    confirmApprove?.let { id ->
        ConfirmDialog(
            title = tr("Approve this change?", "الموافقة على هذا التغيير؟"),
            message = tr("Approval authorises the backend to apply the diff to the development environment. Production stays separate.",
                "الموافقة تسمح للخلفية بتطبيق الفرق على بيئة التطوير. الإنتاج يبقى منفصلًا."),
            confirmLabel = tr("Approve", "موافقة"),
            onConfirm = {
                confirmApprove = null
                lastAction = tr("Approved locally. With no backend connected, the change was not applied.",
                    "تمت الموافقة محليًا. بدون خلفية موصولة لم يُطبَّق التغيير.")
            },
            onDismiss = { confirmApprove = null }
        )
    }
}
