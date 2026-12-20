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
import androidx.compose.material.icons.filled.Archive
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.DataObject
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Upload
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.data.FileKind
import com.gerviz.app.core.data.MemoryKind
import com.gerviz.app.core.data.PreviewFile
import com.gerviz.app.core.data.PreviewMemory
import com.gerviz.app.core.data.SampleData
import com.gerviz.app.core.designsystem.ConfirmDialog
import com.gerviz.app.core.designsystem.GervizButton
import com.gerviz.app.core.designsystem.GervizCard
import com.gerviz.app.core.designsystem.GervizColors
import com.gerviz.app.core.designsystem.GervizOutlinedButton
import com.gerviz.app.core.designsystem.GervizRadius
import com.gerviz.app.core.designsystem.GervizSpacing
import com.gerviz.app.core.designsystem.GervizTopBar
import com.gerviz.app.core.designsystem.InfoRow
import com.gerviz.app.core.designsystem.MetricTile
import com.gerviz.app.core.designsystem.NotConnectedNote
import com.gerviz.app.core.designsystem.PreviewChip
import com.gerviz.app.core.designsystem.SearchField
import com.gerviz.app.core.designsystem.SectionHeader
import com.gerviz.app.core.designsystem.StatusPill
import com.gerviz.app.core.designsystem.ToggleRow
import com.gerviz.app.core.i18n.LocalLang
import com.gerviz.app.core.i18n.tr

@Composable
fun MemoryScreen(container: AppContainer, onBack: (() -> Unit)? = null) {
    val lang = LocalLang.current
    var query by remember { mutableStateOf("") }
    var filter by remember { mutableIntStateOf(0) }
    var pendingRemove by remember { mutableStateOf<String?>(null) }
    var confirmClear by remember { mutableStateOf(false) }
    var note by remember { mutableStateOf<String?>(null) }
    val filters = listOf(tr("All", "الكل"), tr("Persistent", "دائم"), tr("Temporary", "مؤقت"))
    val memoryItems = SampleData.memoryItems.filter { m ->
        (m.title.of(lang).contains(query, true) || m.category.of(lang).contains(query, true)) &&
            when (filter) {
                1 -> m.kind == MemoryKind.PERSISTENT
                2 -> m.kind == MemoryKind.TEMPORARY
                else -> true
            }
    }

    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(
            title = tr("Memory & knowledge", "الذاكرة والمعرفة"),
            subtitle = tr("What GERVIZ remembers, and for how long", "ما يحتفظ به جيرفيز، ولكم مدة"),
            onBack = onBack
        )
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            item {
                GervizCard(Modifier.fillMaxWidth(), accent = true) {
                    Text(tr("Two kinds of context", "نوعان من السياق"),
                        style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        tr("Temporary context lives only inside a conversation. Persistent memory is saved across sessions until you remove it.",
                            "السياق المؤقت يعيش داخل المحادثة فقط. الذاكرة الدائمة تُحفظ بين الجلسات حتى تحذفها."),
                        style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
                    )
                }
            }
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MetricTile(tr("Saved items", "عناصر محفوظة"), "${SampleData.memoryItems.size}", null, Modifier.weight(1f))
                    MetricTile(tr("Persistent", "دائم"),
                        "${SampleData.memoryItems.count { it.kind == MemoryKind.PERSISTENT }}", null, Modifier.weight(1f))
                    MetricTile(tr("Temporary", "مؤقت"),
                        "${SampleData.memoryItems.count { it.kind == MemoryKind.TEMPORARY }}", null, Modifier.weight(1f))
                }
            }
            item {
                NotConnectedNote(
                    tr("Memory entries are previews. Real memory loads from /api/v1/memory once your backend is connected.",
                        "عناصر الذاكرة معاينة. الذاكرة الحقيقية تُحمّل من /api/v1/memory بعد توصيل خلفيتك.")
                )
            }
            item { SearchField(query, { query = it }, tr("Search memory…", "ابحث في الذاكرة…")) }
            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(filters.size) { i ->
                        val active = i == filter
                        Box(
                            Modifier.clip(RoundedCornerShape(GervizRadius.Pill))
                                .background(if (active) GervizColors.GoldAccent.copy(alpha = 0.16f) else GervizColors.SurfacePrimary)
                                .border(1.dp, if (active) GervizColors.GoldAccent.copy(alpha = 0.5f) else GervizColors.BorderSubtle,
                                    RoundedCornerShape(GervizRadius.Pill))
                                .clickable { filter = i }
                                .padding(horizontal = 14.dp, vertical = 8.dp)
                        ) { Text(filters[i], style = MaterialTheme.typography.labelMedium,
                            color = if (active) GervizColors.GoldHighlight else GervizColors.TextMuted) }
                    }
                }
            }
            items(memoryItems) { m ->
                MemoryRow(m, onRemove = { pendingRemove = m.id })
            }
            item {
                SectionHeader(tr("Memory permissions", "صلاحيات الذاكرة"))
                GervizCard(Modifier.fillMaxWidth()) {
                    ToggleRow(tr("Save new facts automatically", "حفظ الحقائق الجديدة تلقائيًا"),
                        tr("Backend policy · read-only here", "سياسة الخلفية · للقراءة هنا"), true, false, {})
                    ToggleRow(tr("Use memory in conversations", "استخدام الذاكرة في المحادثات"),
                        tr("Backend policy · read-only here", "سياسة الخلفية · للقراءة هنا"), true, false, {})
                    ToggleRow(tr("Allow memory from files", "السماح بذاكرة من الملفات"),
                        tr("Backend policy · read-only here", "سياسة الخلفية · للقراءة هنا"), false, false, {})
                }
            }
            item {
                SectionHeader(tr("Privacy controls", "أدوات الخصوصية"))
                GervizOutlinedButton(tr("Clear temporary context", "مسح السياق المؤقت"), { confirmClear = true }, Modifier.fillMaxWidth())
            }
            note?.let { item { NotConnectedNote(it) } }
            item { Spacer(Modifier.height(20.dp)) }
        }
    }

    pendingRemove?.let { id ->
        ConfirmDialog(
            title = tr("Remove this memory?", "حذف هذه الذاكرة؟"),
            message = tr("GERVIZ would forget this item. Removal is performed by the backend; this UI does not delete anything.",
                "جيرفيز سينسى هذا العنصر. الحذف تنفّذه الخلفية؛ هذه الواجهة لا تحذف شيئًا."),
            confirmLabel = tr("Remove", "حذف"),
            onConfirm = {
                pendingRemove = null
                note = tr("Not removed: no backend connected.", "لم يُحذف: لا خلفية موصولة.")
            },
            onDismiss = { pendingRemove = null },
            danger = true
        )
    }
    if (confirmClear) {
        ConfirmDialog(
            title = tr("Clear temporary context?", "مسح السياق المؤقت؟"),
            message = tr("This clears conversation-only context. Persistent memory is not touched.",
                "ده يمسح السياق الخاص بالمحادثات فقط. الذاكرة الدائمة لا تُمسّ."),
            confirmLabel = tr("Clear", "مسح"),
            onConfirm = {
                confirmClear = false
                note = tr("Cleared locally only: no backend connected.", "تم المسح محليًا فقط: لا خلفية موصولة.")
            },
            onDismiss = { confirmClear = false },
            danger = true
        )
    }
}

@Composable
private fun MemoryRow(m: PreviewMemory, onRemove: () -> Unit) {
    val lang = LocalLang.current
    GervizCard(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(m.title.of(lang), Modifier.weight(1f), style = MaterialTheme.typography.titleSmall,
                color = GervizColors.TextPrimary, maxLines = 3, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.width(8.dp))
            StatusPill(
                if (m.kind == MemoryKind.PERSISTENT) tr("Persistent", "دائم") else tr("Temporary", "مؤقت"),
                if (m.kind == MemoryKind.PERSISTENT) GervizColors.GoldAccent else GervizColors.TextMuted
            )
        }
        Text("${m.category.of(lang)} · ${m.source.of(lang)} · ${m.added.of(lang)}",
            style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
            modifier = Modifier.padding(top = 4.dp))
        Row(Modifier.padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            GervizOutlinedButton(tr("Edit", "تعديل"), {}, enabled = false)
            GervizOutlinedButton(tr("Remove", "حذف"), onRemove)
        }
    }
}

fun fileIcon(kind: FileKind): ImageVector = when (kind) {
    FileKind.DOCUMENT -> Icons.Filled.Description
    FileKind.IMAGE -> Icons.Filled.Image
    FileKind.CODE -> Icons.Filled.Code
    FileKind.ARCHIVE -> Icons.Filled.Archive
    FileKind.DATA -> Icons.Filled.DataObject
}

@Composable
fun FilesScreen(container: AppContainer, onOpen: (String) -> Unit, onBack: (() -> Unit)? = null) {
    val lang = LocalLang.current
    var query by remember { mutableStateOf("") }
    var filter by remember { mutableIntStateOf(0) }
    var note by remember { mutableStateOf<String?>(null) }
    val filters = listOf(tr("All", "الكل"), tr("Recent", "حديث"), tr("Shared", "مشترك"))
    val list = SampleData.files.filter { it.name.contains(query, true) || it.meta.of(lang).contains(query, true) }

    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(
            title = tr("Files", "الملفات"),
            subtitle = tr("Library, previews and processing status", "مكتبة ومعاينات وحالة المعالجة"),
            onBack = onBack,
            actions = {
                com.gerviz.app.core.designsystem.GervizOutlinedButton(
                    tr("Upload", "رفع"),
                    { note = tr("Upload needs the backend file endpoint; nothing is sent from this UI build.",
                        "الرفع يحتاج نقطة الملفات في الخلفية؛ لا يُرسَل شيء من بناء الواجهة ده.") }
                )
            }
        )
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            item { SearchField(query, { query = it }, tr("Search files…", "ابحث في الملفات…")) }
            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(filters.size) { i ->
                        val active = i == filter
                        Box(
                            Modifier.clip(RoundedCornerShape(GervizRadius.Pill))
                                .background(if (active) GervizColors.GoldAccent.copy(alpha = 0.16f) else GervizColors.SurfacePrimary)
                                .border(1.dp, if (active) GervizColors.GoldAccent.copy(alpha = 0.5f) else GervizColors.BorderSubtle,
                                    RoundedCornerShape(GervizRadius.Pill))
                                .clickable { filter = i }
                                .padding(horizontal = 14.dp, vertical = 8.dp)
                        ) { Text(filters[i], style = MaterialTheme.typography.labelMedium,
                            color = if (active) GervizColors.GoldHighlight else GervizColors.TextMuted) }
                    }
                }
            }
            item {
                NotConnectedNote(
                    tr("The file library is a preview. Real files, previews and sharing come from your backend storage.",
                        "مكتبة الملفات معاينة. الملفات والمعاينات والمشاركة الحقيقية تأتي من تخزين خلفيتك.")
                )
            }
            note?.let { item { NotConnectedNote(it) } }
            items(list) { f ->
                GervizCard(Modifier.fillMaxWidth(), onClick = { onOpen(f.id) }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(36.dp).clip(RoundedCornerShape(10.dp)).background(GervizColors.SurfaceElevated),
                            contentAlignment = Alignment.Center) {
                            Icon(fileIcon(f.kind), contentDescription = null, tint = GervizColors.CopperPrimary, modifier = Modifier.size(17.dp))
                        }
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text(f.name, style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary,
                                maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(f.meta.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                        }
                        StatusPill(
                            f.status.of(lang),
                            if (f.status.en.contains("Processed")) GervizColors.Success else GervizColors.Warning
                        )
                    }
                }
            }
            item { Spacer(Modifier.height(20.dp)) }
        }
    }
}

@Composable
fun FilePreviewScreen(container: AppContainer, id: String, onBack: () -> Unit) {
    val lang = LocalLang.current
    val f = SampleData.files.firstOrNull { it.id == id }
    var note by remember { mutableStateOf<String?>(null) }
    if (f == null) {
        Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
            GervizTopBar(tr("File", "ملف"), onBack = onBack)
        }
        return
    }
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(title = f.name, subtitle = f.meta.of(lang), onBack = onBack)
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                GervizCard(Modifier.fillMaxWidth()) {
                    Box(
                        Modifier.fillMaxWidth().height(180.dp).clip(RoundedCornerShape(12.dp))
                            .background(GervizColors.BackgroundSecondary),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Icon(fileIcon(f.kind), contentDescription = null, tint = GervizColors.TextMuted, modifier = Modifier.size(40.dp))
                            Spacer(Modifier.height(8.dp))
                            Text(tr("Preview needs the file from your backend", "المعاينة تحتاج الملف من خلفيتك"),
                                style = MaterialTheme.typography.bodySmall, color = GervizColors.TextMuted)
                        }
                    }
                }
            }
            item {
                GervizCard(Modifier.fillMaxWidth()) {
                    InfoRow(tr("Type", "النوع"), f.kind.name.lowercase())
                    InfoRow(tr("Size", "الحجم"), f.meta.of(lang))
                    InfoRow(tr("Processing", "المعالجة"), f.status.of(lang))
                    InfoRow(tr("Owner", "المالك"), tr("You", "أنت"))
                }
            }
            item {
                SectionHeader(tr("Permissions", "الصلاحيات"))
                GervizCard(Modifier.fillMaxWidth()) {
                    ToggleRow(tr("Agents can read this file", "الوكلاء يقرأون هذا الملف"),
                        tr("Backend policy · read-only here", "سياسة الخلفية · للقراءة هنا"), true, false, {})
                    ToggleRow(tr("Shared outside GERVIZ", "مشترك خارج جيرفيز"),
                        tr("Backend policy · read-only here", "سياسة الخلفية · للقراءة هنا"), false, false, {})
                }
            }
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    GervizOutlinedButton(tr("Share", "مشاركة"), {
                        note = tr("Sharing needs a backend link; nothing is shared from this UI build.",
                            "المشاركة تحتاج رابطًا من الخلفية؛ لا يُشارك شيء من بناء الواجهة ده.")
                    }, Modifier.weight(1f))
                    GervizOutlinedButton(tr("Delete", "حذف"), {
                        note = tr("Deleting a file is a destructive operation and is not wired in this UI build.",
                            "حذف الملف عملية مدمّرة وغير موصولة في بناء الواجهة ده.")
                    }, Modifier.weight(1f))
                }
            }
            note?.let { item { NotConnectedNote(it) } }
            item { Spacer(Modifier.height(20.dp)) }
        }
    }
}
