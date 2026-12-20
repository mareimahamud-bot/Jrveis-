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
import androidx.compose.material.icons.filled.Extension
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
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.data.IntegrationState
import com.gerviz.app.core.data.PreviewIntegration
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
import com.gerviz.app.core.designsystem.MetricTile
import com.gerviz.app.core.designsystem.NotConnectedNote
import com.gerviz.app.core.designsystem.PreviewChip
import com.gerviz.app.core.designsystem.SectionHeader
import com.gerviz.app.core.designsystem.StatusPill
import com.gerviz.app.core.designsystem.ToggleRow
import com.gerviz.app.core.i18n.LocalLang
import com.gerviz.app.core.i18n.tr

fun integrationColor(state: IntegrationState): Color = when (state) {
    IntegrationState.CONNECTED -> GervizColors.Success
    IntegrationState.AVAILABLE -> GervizColors.GoldAccent
    IntegrationState.DISCONNECTED -> GervizColors.Warning
    IntegrationState.UNAVAILABLE -> GervizColors.TextMuted
}

@Composable
fun integrationStateLabel(state: IntegrationState): String = when (state) {
    IntegrationState.CONNECTED -> tr("Connected", "موصول")
    IntegrationState.AVAILABLE -> tr("Available", "متاح")
    IntegrationState.DISCONNECTED -> tr("Disconnected", "غير موصول")
    IntegrationState.UNAVAILABLE -> tr("Unavailable", "غير متاح")
}

@Composable
fun IntegrationsScreen(container: AppContainer, onOpen: (String) -> Unit, onBack: (() -> Unit)? = null) {
    val lang = LocalLang.current
    var filter by remember { mutableIntStateOf(0) }
    val filters = listOf(
        tr("All", "الكل"), tr("Connected", "موصول"), tr("Available", "متاح"), tr("Unavailable", "غير متاح")
    )
    val list = SampleData.integrations.filter {
        when (filter) {
            1 -> it.state == IntegrationState.CONNECTED
            2 -> it.state == IntegrationState.AVAILABLE || it.state == IntegrationState.DISCONNECTED
            3 -> it.state == IntegrationState.UNAVAILABLE
            else -> true
        }
    }

    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(
            title = tr("Tools & integrations", "الأدوات والتكاملات"),
            subtitle = tr("Marketplace, permissions and API management", "متجر، صلاحيات، وإدارة APIs"),
            onBack = onBack
        )
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MetricTile(tr("Connected", "موصول"),
                        "${SampleData.integrations.count { it.state == IntegrationState.CONNECTED }}",
                        tr("of ${SampleData.integrations.size}", "من ${SampleData.integrations.size}"), Modifier.weight(1f))
                    MetricTile(tr("Available", "متاح"),
                        "${SampleData.integrations.count { it.state == IntegrationState.AVAILABLE }}",
                        tr("ready to connect", "جاهز للتوصيل"), Modifier.weight(1f))
                    MetricTile(tr("Unavailable", "غير متاح"),
                        "${SampleData.integrations.count { it.state == IntegrationState.UNAVAILABLE }}",
                        tr("no connector yet", "بدون موصّل"), Modifier.weight(1f))
                }
            }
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
                        ) {
                            Text(filters[i], style = MaterialTheme.typography.labelMedium,
                                color = if (active) GervizColors.GoldHighlight else GervizColors.TextMuted)
                        }
                    }
                }
            }
            item {
                NotConnectedNote(
                    tr("Connection states are previews. An integration is only shown as connected when your backend reports it connected.",
                        "حالات الاتصال معاينة. التكامل يظهر موصولًا فقط عندما ترجعه خلفيتك موصولًا.")
                )
            }
            items(list) { item ->
                GervizCard(Modifier.fillMaxWidth(), onClick = { onOpen(item.id) }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(36.dp).clip(CircleShape).background(GervizColors.SurfaceElevated),
                            contentAlignment = Alignment.Center) {
                            Text(item.name.take(1), style = MaterialTheme.typography.titleSmall, color = GervizColors.GoldHighlight)
                        }
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text(item.name, style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                            Text(item.category.of(lang), style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                        }
                        StatusPill(integrationStateLabel(item.state), integrationColor(item.state))
                    }
                }
            }
            item {
                SectionHeader(tr("Custom API connections", "اتصالات API مخصصة"))
                GervizCard(Modifier.fillMaxWidth()) {
                    Text(
                        tr("Adding a custom endpoint requires the backend connector registry. This form is UI only and sends nothing.",
                            "إضافة نقطة نهاية مخصصة تحتاج سجل الموصّلات في الخلفية. النموذج ده واجهة فقط ولا يرسل شيء."),
                        style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary
                    )
                    Spacer(Modifier.height(10.dp))
                    GervizOutlinedButton(tr("Add connection", "إضافة اتصال"), {}, Modifier.fillMaxWidth(), enabled = false, icon = Icons.Filled.Add)
                }
            }
            item { Spacer(Modifier.height(20.dp)) }
        }
    }
}

@Composable
fun IntegrationDetailScreen(container: AppContainer, id: String, onBack: () -> Unit) {
    val lang = LocalLang.current
    val item = SampleData.integrations.firstOrNull { it.id == id }
    var showConfirm by remember { mutableStateOf(false) }
    var note by remember { mutableStateOf<String?>(null) }
    if (item == null) {
        Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
            GervizTopBar(tr("Integration", "تكامل"), onBack = onBack)
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text(tr("Unknown integration.", "تكامل غير معروف."), color = GervizColors.TextSecondary)
            }
        }
        return
    }
    Column(Modifier.fillMaxSize().background(GervizColors.BackgroundPrimary)) {
        GervizTopBar(title = item.name, subtitle = item.category.of(lang), onBack = onBack)
        LazyColumn(
            contentPadding = PaddingValues(horizontal = GervizSpacing.Screen, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            item {
                GervizCard(Modifier.fillMaxWidth()) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(item.name, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge, color = GervizColors.TextPrimary)
                        StatusPill(integrationStateLabel(item.state), integrationColor(item.state))
                    }
                    Text(item.desc.of(lang), style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary,
                        modifier = Modifier.padding(top = 6.dp))
                }
            }
            item {
                NotConnectedNote(
                    tr("Connecting, disconnecting and permission changes are performed by the backend. This screen shows the intended flow only.",
                        "التوصيل والفصل وتغيير الصلاحيات تنفّذها الخلفية. الشاشة دي توضح المسار المقصود فقط.")
                )
            }
            item { SectionHeader(tr("Permissions", "الصلاحيات")) }
            if (item.permissions.isEmpty()) {
                item {
                    GervizCard(Modifier.fillMaxWidth()) {
                        Text(tr("No permissions can be granted: this connector does not exist in the verified API map.",
                            "لا توجد صلاحيات متاحة: هذا الموصّل غير موجود في خريطة الـAPI المتحققة."),
                            style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary)
                    }
                }
            } else {
                items(item.permissions) { perm ->
                    GervizCard(Modifier.fillMaxWidth()) {
                        ToggleRow(
                            title = perm.of(lang),
                            subtitle = tr("Required by this integration", "مطلوبة لهذا التكامل"),
                            checked = item.state == IntegrationState.CONNECTED,
                            enabled = false,
                            onCheckedChange = {}
                        )
                    }
                }
            }
            item { SectionHeader(tr("Connection history", "سجل الاتصال"), action = { PreviewChip() }) }
            items(SampleData.activity.take(2)) { a ->
                GervizCard(Modifier.fillMaxWidth()) {
                    Text(a.title.of(lang), style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
                    Text("${a.time.of(lang)} · ${a.detail.of(lang)}", style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
                }
            }
            item {
                SectionHeader(tr("API management", "إدارة الـAPI"))
                GervizCard(Modifier.fillMaxWidth()) {
                    InfoRow(tr("Auth type", "نوع المصادقة"), tr("OAuth 2.0", "OAuth 2.0"))
                    InfoRow(tr("Token storage", "تخزين الرمز"), tr("Backend only", "في الخلفية فقط"))
                    InfoRow(tr("Scope review", "مراجعة النطاقات"), tr("Required before connect", "مطلوبة قبل التوصيل"), GervizColors.Warning)
                }
            }
            item {
                if (item.state == IntegrationState.CONNECTED) {
                    GervizOutlinedButton(tr("Disconnect", "فصل"), { showConfirm = true }, Modifier.fillMaxWidth())
                } else {
                    GervizButton(
                        tr("Connect", "توصيل"),
                        { note = tr("Nothing connected: the connector runs on your backend and it is not configured in this UI build.",
                            "لم يتم توصيل شيء: الموصّل يعمل في خلفيتك وغير مضبوط في بناء الواجهة ده.") },
                        Modifier.fillMaxWidth(),
                        enabled = item.state == IntegrationState.AVAILABLE
                    )
                }
            }
            note?.let { item { NotConnectedNote(it) } }
            item { Spacer(Modifier.height(20.dp)) }
        }
    }
    if (showConfirm) {
        ConfirmDialog(
            title = tr("Disconnect ${item.name}?", "فصل ${item.name}؟"),
            message = tr("Agents using this integration would lose access immediately. The backend performs the disconnect.",
                "الوكلاء الذين يستخدمون هذا التكامل سيفقدون الوصول فورًا. الخلفية تنفّذ الفصل."),
            confirmLabel = tr("Disconnect", "فصل"),
            onConfirm = {
                showConfirm = false
                note = tr("Not disconnected: no backend is connected in this UI build.",
                    "لم يتم الفصل: لا خلفية موصولة في بناء الواجهة ده.")
            },
            onDismiss = { showConfirm = false },
            danger = true
        )
    }
}
