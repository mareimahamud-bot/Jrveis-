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
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material.icons.filled.TaskAlt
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.data.NotificationKind
import com.gerviz.app.core.data.PreviewNotification
import com.gerviz.app.core.data.SampleData
import com.gerviz.app.core.designsystem.GervizCard
import com.gerviz.app.core.designsystem.GervizColors
import com.gerviz.app.core.designsystem.GervizOutlinedButton
import com.gerviz.app.core.designsystem.GervizRadius
import com.gerviz.app.core.designsystem.GervizSpacing
import com.gerviz.app.core.designsystem.GervizTopBar
import com.gerviz.app.core.designsystem.NotConnectedNote
import com.gerviz.app.core.designsystem.SectionHeader
import com.gerviz.app.core.designsystem.ToggleRow
import com.gerviz.app.core.i18n.LocalLang
import com.gerviz.app.core.i18n.tr

fun notifIcon(kind: NotificationKind): ImageVector = when (kind) {
    NotificationKind.AGENT -> Icons.Filled.Groups
    NotificationKind.TASK -> Icons.Filled.TaskAlt
    NotificationKind.ERROR -> Icons.Filled.Error
    NotificationKind.SECURITY -> Icons.Filled.Security
    NotificationKind.SYSTEM -> Icons.Filled.SystemUpdate
}

fun notifColor(kind: NotificationKind): Color = when (kind) {
    NotificationKind.AGENT -> GervizColors.GoldAccent
    NotificationKind.TASK -> GervizColors.Success
    NotificationKind.ERROR -> GervizColors.Error
    NotificationKind.SECURITY -> GervizColors.Warning
    NotificationKind.SYSTEM -> GervizColors.TextMuted
}

@Composable
fun NotificationsScreen(container: AppContainer, onBack: (() -> Unit)? = null) {
    val lang = LocalLang.current
    var filter by remember { mutableIntStateOf(0) }
    var readAll by remember { mutableStateOf(false) }
    val filters = listOf(tr("All", "الكل"), tr("Agents", "الوكلاء"), tr("Tasks", "المهام"), tr("Errors", "الأخطاء"), tr("Security", "الأمان"))
    val list = SampleData.notifications.filter {
        when (filter) {
            1 -> it.kind == NotificationKind.AGENT
            2 -> it.kind == NotificationKind.TASK
            3 -> it.kind == NotificationKind.ERROR
            4 -> it.kind == NotificationKind.SECURITY
            else -> true
        }
    }

    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(
            title = tr("Notifications & activity", "الإشعارات والنشاط"),
            subtitle = tr("${SampleData.notifications.count { it.unread && !readAll }} unread", "${SampleData.notifications.count { it.unread && !readAll }} غير مقروء"),
            onBack = onBack
        )
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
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
                    tr("Notifications are previews. Live items come from /api/v1/notifications; push delivery needs the backend notification service.",
                        "الإشعارات معاينة. العناصر الحقيقية تأتي من /api/v1/notifications؛ الدفع يحتاج خدمة الإشعارات في الخلفية.")
                )
            }
            items(list) { n -> NotificationRow(n, readAll) }
            item {
                SectionHeader(tr("Activity timeline", "الخط الزمني للنشاط"))
                GervizCard(Modifier.fillMaxWidth()) {
                    SampleData.activity.forEachIndexed { i, a ->
                        Row(Modifier.fillMaxWidth().padding(vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(7.dp).clip(CircleShape).background(if (a.ok) GervizColors.Success else GervizColors.Error))
                            Spacer(Modifier.width(10.dp))
                            Column(Modifier.weight(1f)) {
                                Text(a.title.of(lang), style = MaterialTheme.typography.bodySmall, color = GervizColors.TextPrimary)
                                Text(a.detail.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                            }
                            Text(a.time.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                        }
                        if (i != SampleData.activity.lastIndex) {
                            Box(Modifier.fillMaxWidth().height(1.dp).background(GervizColors.BorderSubtle))
                        }
                    }
                }
            }
            item {
                SectionHeader(tr("Preferences", "التفضيلات"))
                GervizCard(Modifier.fillMaxWidth()) {
                    ToggleRow(tr("Agent notifications", "إشعارات الوكلاء"),
                        tr("When an agent finishes or needs approval", "عندما ينتهي وكيل أو يحتاج موافقة"), true, false, {})
                    ToggleRow(tr("Task completion", "إكمال المهام"), null, true, false, {})
                    ToggleRow(tr("Execution errors", "أخطاء التنفيذ"), null, true, false, {})
                    ToggleRow(tr("Security alerts", "تنبيهات الأمان"), null, true, false, {})
                    ToggleRow(tr("System updates", "تحديثات النظام"), null, false, false, {})
                }
            }
            item {
                GervizOutlinedButton(tr("Mark all as read", "تعليم الكل كمقروء"), { readAll = true }, Modifier.fillMaxWidth())
            }
            item { Spacer(Modifier.height(20.dp)) }
        }
    }
}

@Composable
private fun NotificationRow(n: PreviewNotification, readAll: Boolean) {
    val lang = LocalLang.current
    val unread = n.unread && !readAll
    GervizCard(Modifier.fillMaxWidth()) {
        Row(verticalAlignment = Alignment.Top) {
            Box(Modifier.size(34.dp).clip(CircleShape).background(notifColor(n.kind).copy(alpha = 0.14f)),
                contentAlignment = Alignment.Center) {
                Icon(notifIcon(n.kind), contentDescription = null, tint = notifColor(n.kind), modifier = Modifier.size(16.dp))
            }
            Spacer(Modifier.width(10.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(n.title.of(lang), Modifier.weight(1f), style = MaterialTheme.typography.titleSmall,
                        color = GervizColors.TextPrimary, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    if (unread) {
                        Spacer(Modifier.width(6.dp))
                        Box(Modifier.size(7.dp).clip(CircleShape).background(GervizColors.GoldAccent))
                    }
                }
                Text(n.body.of(lang), style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary,
                    modifier = Modifier.padding(top = 3.dp))
                Text(n.time.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted,
                    modifier = Modifier.padding(top = 4.dp))
            }
        }
    }
}
