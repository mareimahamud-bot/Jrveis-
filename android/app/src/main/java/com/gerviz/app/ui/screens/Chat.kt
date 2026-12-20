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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AttachFile
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.data.SampleData
import com.gerviz.app.core.designsystem.ConfirmDialog
import com.gerviz.app.core.designsystem.GervizCard
import com.gerviz.app.core.designsystem.GervizCodeTextStyle
import com.gerviz.app.core.designsystem.GervizColors
import com.gerviz.app.core.designsystem.GervizOrb
import com.gerviz.app.core.designsystem.GervizOutlinedButton
import com.gerviz.app.core.designsystem.GervizRadius
import com.gerviz.app.core.designsystem.GervizSpacing
import com.gerviz.app.core.designsystem.GervizTextField
import com.gerviz.app.core.designsystem.GervizTopBar
import com.gerviz.app.core.designsystem.NotConnectedNote
import com.gerviz.app.core.designsystem.OrbState
import com.gerviz.app.core.designsystem.PreviewChip
import com.gerviz.app.core.designsystem.SearchField
import com.gerviz.app.core.designsystem.SectionHeader
import com.gerviz.app.core.designsystem.StatusPill
import com.gerviz.app.core.i18n.LocalLang
import com.gerviz.app.core.i18n.tr
import com.gerviz.app.core.network.ChatRequest
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

data class Msg(
    val id: Int,
    val text: String,
    val mine: Boolean,
    val state: String = "done"
)

@Composable
fun ConversationsScreen(container: AppContainer, onOpen: (String) -> Unit, onNew: () -> Unit, onBack: (() -> Unit)? = null) {
    val lang = LocalLang.current
    var query by remember { mutableStateOf("") }
    var pendingDelete by remember { mutableStateOf<String?>(null) }
    val list = SampleData.conversations.filter { it.title.of(lang).contains(query, true) || it.preview.of(lang).contains(query, true) }

    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(
            title = tr("Conversations", "المحادثات"),
            subtitle = tr("Search, open, or start a new conversation", "ابحث أو افتح أو ابدأ محادثة جديدة"),
            onBack = onBack,
            actions = {
                IconButton(onNew) { Icon(Icons.Filled.Add, contentDescription = tr("New conversation", "محادثة جديدة"), tint = GervizColors.GoldAccent) }
            }
        )
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            item { SearchField(query, { query = it }, tr("Search conversations…", "ابحث في المحادثات…")) }
            item {
                NotConnectedNote(
                    tr("Conversation history loads from /api/v1/jarvis/conversations. These entries are previews.",
                        "سجل المحادثات يُحمّل من /api/v1/jarvis/conversations. العناصر دي معاينة.")
                )
            }
            items(list) { c ->
                GervizCard(Modifier.fillMaxWidth(), onClick = { onOpen(c.id) }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(c.title.of(lang), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary,
                                maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(c.preview.of(lang), style = MaterialTheme.typography.bodySmall, color = GervizColors.TextMuted,
                                maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Text(c.time.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                                modifier = Modifier.padding(top = 4.dp))
                        }
                        IconButton({ pendingDelete = c.id }) {
                            Icon(Icons.Filled.Delete, contentDescription = tr("Delete", "حذف"), tint = GervizColors.TextMuted,
                                modifier = Modifier.size(18.dp))
                        }
                    }
                }
            }
        }
    }
    pendingDelete?.let {
        ConfirmDialog(
            title = tr("Delete conversation?", "حذف المحادثة؟"),
            message = tr("This removes the conversation from this device's list. Deleting on the backend is not wired in this UI build.",
                "ده يشيل المحادثة من قائمة الجهاز. الحذف في الخلفية غير موصول في بناء الواجهة ده."),
            confirmLabel = tr("Delete", "حذف"),
            onConfirm = { pendingDelete = null },
            onDismiss = { pendingDelete = null },
            danger = true
        )
    }
}

@Composable
fun ChatThreadScreen(container: AppContainer, conversationId: String?, onBack: () -> Unit) {
    val lang = LocalLang.current
    val clipboard = LocalClipboardManager.current
    val scope = rememberCoroutineScope()
    val messages = remember {
        mutableStateListOf(
            Msg(0, tr(
                "I am GERVIZ. Ask me anything, or delegate a task to one of the 40 agents.",
                "أنا جيرفيز. اسألني أي حاجة، أو فوّض مهمة لواحد من الـ40 وكيل."
            ), false)
        )
    }
    var input by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var job by remember { mutableStateOf<Job?>(null) }
    var showAttach by remember { mutableStateOf(false) }
    var nextId by remember { mutableStateOf(1) }
    val listState = rememberLazyListState()
    val conversation = SampleData.conversations.firstOrNull { it.id == conversationId }

    LaunchedEffect(messages.size) {
        if (messages.isNotEmpty()) listState.animateScrollToItem(messages.size - 1)
    }

    fun send(text: String) {
        if (text.isBlank()) return
        messages.add(Msg(nextId++, text, true))
        input = ""
        val api = container.api()
        if (api == null) {
            messages.add(Msg(nextId++, tr(
                "Backend is not connected. Add your backend URL in Settings → Backend connection, then sign in. Nothing was sent anywhere.",
                "الخلفية غير موصولة. أضف رابط الخلفية من الإعدادات ← اتصال الخلفية ثم سجّل الدخول. لم يُرسَل شيء."
            ), false))
            return
        }
        busy = true
        job = scope.launch {
            try {
                val res = api.chat(ChatRequest(text, conversationId))
                messages.add(Msg(nextId++, res.reply ?: res.message ?: tr("(empty response)", "(رد فارغ)"), false))
            } catch (e: Exception) {
                messages.add(Msg(nextId++, tr("Error: ", "خطأ: ") + (e.message ?: "unknown"), false, "error"))
            }
            busy = false
        }
    }

    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary).imePadding()) {
        GervizTopBar(
            title = conversation?.title?.of(lang) ?: tr("New conversation", "محادثة جديدة"),
            subtitle = if (container.isBackendConfigured) tr("Connected to your backend", "متصلة بخلفيتك")
            else tr("Not connected — replies are not real", "غير متصلة — الردود غير حقيقية"),
            onBack = onBack,
            actions = {
                if (busy) {
                    IconButton({ job?.cancel(); busy = false }) {
                        Icon(Icons.Filled.Stop, contentDescription = tr("Stop generation", "إيقاف التوليد"), tint = GervizColors.Error)
                    }
                }
            }
        )
        LazyColumn(
            state = listState,
            modifier = Modifier.weight(1f),
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            if (!container.isBackendConfigured) {
                item {
                    NotConnectedNote(
                        tr("This thread is a UI preview. Messages you send go to your backend only after you configure its URL and sign in.",
                            "المحادثة دي معاينة واجهة. رسائلك تُرسَل لخلفيتك فقط بعد ضبط الرابط وتسجيل الدخول.")
                    )
                }
            }
            items(messages, key = { it.id }) { m ->
                Column(
                    Modifier.fillMaxWidth(),
                    horizontalAlignment = if (m.mine) Alignment.End else Alignment.Start
                ) {
                    Box(
                        Modifier.fillMaxWidth(0.88f)
                            .clip(RoundedCornerShape(16.dp))
                            .background(if (m.mine) GervizColors.SurfaceElevated else GervizColors.SurfacePrimary)
                            .border(1.dp, if (m.state == "error") GervizColors.Error.copy(alpha = 0.5f) else GervizColors.BorderSubtle,
                                RoundedCornerShape(16.dp))
                            .padding(14.dp)
                    ) {
                        Column {
                            MarkdownLite(m.text, m.mine)
                        }
                    }
                    if (!m.mine) {
                        Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                            IconButton({ clipboard.setText(AnnotatedString(m.text)) }, Modifier.size(34.dp)) {
                                Icon(Icons.Filled.ContentCopy, contentDescription = tr("Copy", "نسخ"), tint = GervizColors.TextMuted, modifier = Modifier.size(15.dp))
                            }
                            IconButton({ send(tr("Regenerate the previous answer.", "أعد توليد الرد السابق.")) }, Modifier.size(34.dp)) {
                                Icon(Icons.Filled.Refresh, contentDescription = tr("Regenerate", "إعادة توليد"), tint = GervizColors.TextMuted, modifier = Modifier.size(15.dp))
                            }
                            IconButton({ clipboard.setText(AnnotatedString(m.text)) }, Modifier.size(34.dp)) {
                                Icon(Icons.Filled.Share, contentDescription = tr("Share", "مشاركة"), tint = GervizColors.TextMuted, modifier = Modifier.size(15.dp))
                            }
                        }
                    } else {
                        IconButton({ input = m.text }, Modifier.size(34.dp)) {
                            Icon(Icons.Filled.Edit, contentDescription = tr("Edit message", "تعديل الرسالة"), tint = GervizColors.TextMuted, modifier = Modifier.size(14.dp))
                        }
                    }
                }
            }
            if (busy) {
                item {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        GervizOrb(OrbState.THINKING, Modifier.size(40.dp))
                        Spacer(Modifier.width(8.dp))
                        Text(tr("Thinking…", "يفكر…"), style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary)
                    }
                }
            }
        }
        if (showAttach) {
            Column(Modifier.padding(horizontal = GervizSpacing.Screen)) {
                NotConnectedNote(
                    tr("File and image attachments need the backend upload endpoint. Picking files is not wired yet, so nothing is attached.",
                        "المرفقات تحتاج نقطة الرفع في الخلفية. اختيار الملفات غير موصول بعد، فمفيش مرفق.")
                )
            }
        }
        Row(
            Modifier.fillMaxWidth().padding(horizontal = GervizSpacing.Screen, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton({ showAttach = !showAttach }) {
                Icon(Icons.Filled.AttachFile, contentDescription = tr("Attach", "إرفاق"), tint = GervizColors.TextMuted)
            }
            androidx.compose.material3.OutlinedTextField(
                value = input,
                onValueChange = { input = it },
                modifier = Modifier.weight(1f),
                placeholder = { Text(tr("Message GERVIZ…", "اكتب لجيرفيز…"), color = GervizColors.TextMuted) },
                maxLines = 4,
                shape = RoundedCornerShape(GervizRadius.Control),
                colors = com.gerviz.app.core.designsystem.fieldColors()
            )
            IconButton({ input = tr("(voice input)", "(إدخال صوتي)") }) {
                Icon(Icons.Filled.Mic, contentDescription = tr("Voice input", "إدخال صوتي"), tint = GervizColors.TextMuted)
            }
            IconButton(
                { send(input) },
                modifier = Modifier.size(48.dp).clip(CircleShape).background(GervizColors.CopperPrimary)
            ) { Icon(Icons.Filled.Send, contentDescription = tr("Send", "إرسال"), tint = GervizColors.TextPrimary) }
        }
    }
}

/** Minimal markdown: fenced code blocks in monospace, inline emphasis stripped, paragraphs kept. */
@Composable
fun MarkdownLite(text: String, mine: Boolean) {
    val parts = text.split("```")
    parts.forEachIndexed { index, part ->
        if (index % 2 == 1) {
            Box(
                Modifier.fillMaxWidth().padding(vertical = 6.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(GervizColors.BackgroundPrimary)
                    .border(1.dp, GervizColors.BorderSubtle, RoundedCornerShape(10.dp))
                    .padding(10.dp)
            ) {
                Text(part.trim('\n'), style = GervizCodeTextStyle, color = GervizColors.GoldHighlight)
            }
        } else if (part.isNotBlank()) {
            Text(
                part.trim(),
                style = MaterialTheme.typography.bodyMedium,
                color = if (mine) GervizColors.TextPrimary else GervizColors.TextPrimary
            )
        }
    }
}
