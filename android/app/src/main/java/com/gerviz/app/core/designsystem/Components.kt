package com.gerviz.app.core.designsystem

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Info
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.i18n.tr

@Composable
fun GervizTopBar(
    title: String,
    subtitle: String? = null,
    onBack: (() -> Unit)? = null,
    actions: @Composable RowScope.() -> Unit = {}
) {
    Column(Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = GervizSpacing.Screen, vertical = 10.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            if (onBack != null) {
                IconButton(onClick = onBack) {
                    Icon(Icons.Filled.ArrowBack, contentDescription = tr("Back", "رجوع"), tint = GervizColors.TextPrimary)
                }
                Spacer(Modifier.width(2.dp))
            }
            Column(Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.headlineSmall,
                    color = GervizColors.TextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                if (subtitle != null) {
                    Text(subtitle, style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary)
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically, content = actions)
        }
    }
}

@Composable
fun GervizCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    accent: Boolean = false,
    content: @Composable ColumnScope.() -> Unit
) {
    val shape = RoundedCornerShape(GervizRadius.Card)
    Column(
        modifier
            .clip(shape)
            .background(GervizColors.SurfacePrimary)
            .border(1.dp, if (accent) GervizColors.CopperPrimary.copy(alpha = 0.55f) else GervizColors.BorderSubtle, shape)
            .then(if (onClick != null) Modifier.clickable { onClick() } else Modifier)
            .padding(GervizSpacing.Card),
        content = content
    )
}

@Composable
fun SectionTitle(text: String, modifier: Modifier = Modifier) {
    Text(
        text,
        modifier.padding(top = 8.dp, bottom = 4.dp),
        style = MaterialTheme.typography.titleLarge,
        color = GervizColors.TextPrimary
    )
}

@Composable
fun SectionHeader(title: String, action: (@Composable () -> Unit)? = null) {
    Row(
        Modifier.fillMaxWidth().padding(top = 10.dp, bottom = 6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(title, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, color = GervizColors.TextPrimary)
        action?.invoke()
    }
}

@Composable
fun StatusPill(text: String, color: Color = GervizColors.GoldAccent) {
    Box(
        Modifier.clip(RoundedCornerShape(GervizRadius.Pill))
            .background(color.copy(alpha = 0.14f))
            .border(1.dp, color.copy(alpha = 0.35f), RoundedCornerShape(GervizRadius.Pill))
            .padding(horizontal = 10.dp, vertical = 4.dp)
    ) {
        Text(text, color = color, style = MaterialTheme.typography.labelSmall, maxLines = 1)
    }
}

@Composable
fun GervizButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true
) {
    Button(
        onClick = onClick,
        modifier = modifier.heightIn(min = 52.dp),
        enabled = enabled,
        shape = RoundedCornerShape(GervizRadius.Control),
        colors = ButtonDefaults.buttonColors(
            containerColor = GervizColors.CopperPrimary,
            contentColor = GervizColors.TextPrimary,
            disabledContainerColor = GervizColors.SurfaceElevated,
            disabledContentColor = GervizColors.TextMuted
        )
    ) { Text(text, style = MaterialTheme.typography.labelLarge) }
}

@Composable
fun GervizOutlinedButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    icon: ImageVector? = null
) {
    OutlinedButton(
        onClick = onClick,
        modifier = modifier.heightIn(min = 52.dp),
        enabled = enabled,
        shape = RoundedCornerShape(GervizRadius.Control),
        colors = ButtonDefaults.outlinedButtonColors(
            contentColor = GervizColors.GoldAccent,
            disabledContentColor = GervizColors.TextMuted
        )
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = null, modifier = Modifier.size(18.dp))
            Spacer(Modifier.width(8.dp))
        }
        Text(text, style = MaterialTheme.typography.labelLarge)
    }
}

@Composable
fun EmptyState(title: String, hint: String, icon: ImageVector = Icons.Filled.Info) {
    Column(
        Modifier.fillMaxWidth().padding(vertical = 28.dp, horizontal = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            Modifier.size(48.dp).clip(CircleShape).background(GervizColors.SurfaceElevated),
            contentAlignment = Alignment.Center
        ) { Icon(icon, contentDescription = null, tint = GervizColors.TextMuted, modifier = Modifier.size(22.dp)) }
        Spacer(Modifier.height(12.dp))
        Text(title, style = MaterialTheme.typography.titleMedium, color = GervizColors.TextPrimary)
        Spacer(Modifier.height(4.dp))
        Text(hint, style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary)
    }
}

/** Amber note used everywhere something is not connected to a real backend yet. */
@Composable
fun NotConnectedNote(text: String, modifier: Modifier = Modifier) {
    Row(
        modifier.fillMaxWidth()
            .clip(RoundedCornerShape(GervizRadius.Panel))
            .background(GervizColors.Warning.copy(alpha = 0.09f))
            .border(1.dp, GervizColors.Warning.copy(alpha = 0.32f), RoundedCornerShape(GervizRadius.Panel))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.Top
    ) {
        Icon(
            Icons.Filled.Info,
            contentDescription = null,
            tint = GervizColors.Warning,
            modifier = Modifier.size(16.dp).padding(top = 1.dp)
        )
        Spacer(Modifier.width(8.dp))
        Text(text, style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary)
    }
}

/** Marks content that is sample data, never real backend data. */
@Composable
fun PreviewChip(text: String = tr("Preview data", "بيانات معاينة")) {
    Box(
        Modifier.clip(RoundedCornerShape(GervizRadius.Pill))
            .background(GervizColors.SurfaceElevated)
            .border(1.dp, GervizColors.BorderSubtle, RoundedCornerShape(GervizRadius.Pill))
            .padding(horizontal = 8.dp, vertical = 3.dp)
    ) {
        Text(text, style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
    }
}

@Composable
fun InfoRow(label: String, value: String, valueColor: Color = GervizColors.TextPrimary) {
    Row(Modifier.fillMaxWidth().padding(vertical = 5.dp), verticalAlignment = Alignment.Top) {
        Text(label, Modifier.weight(1f), style = MaterialTheme.typography.bodySmall, color = GervizColors.TextSecondary)
        Text(value, style = MaterialTheme.typography.bodyMedium, color = valueColor)
    }
}

@Composable
fun ToggleRow(
    title: String,
    subtitle: String? = null,
    checked: Boolean,
    enabled: Boolean = true,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(Modifier.weight(1f).padding(end = 12.dp)) {
            Text(title, style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
            if (subtitle != null) {
                Text(subtitle, style = MaterialTheme.typography.bodySmall, color = GervizColors.TextMuted)
            }
        }
        Switch(
            checked = checked,
            onCheckedChange = onCheckedChange,
            enabled = enabled,
            colors = SwitchDefaults.colors(
                checkedThumbColor = GervizColors.BackgroundPrimary,
                checkedTrackColor = GervizColors.GoldAccent,
                uncheckedThumbColor = GervizColors.TextMuted,
                uncheckedTrackColor = GervizColors.SurfaceElevated,
                uncheckedBorderColor = GervizColors.BorderSubtle
            )
        )
    }
}

@Composable
fun SegmentedTabs(tabs: List<String>, selected: Int, onSelect: (Int) -> Unit) {
    Row(
        Modifier.fillMaxWidth()
            .clip(RoundedCornerShape(GervizRadius.Control))
            .background(GervizColors.BackgroundSecondary)
            .border(1.dp, GervizColors.BorderSubtle, RoundedCornerShape(GervizRadius.Control))
            .padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        tabs.forEachIndexed { index, label ->
            val active = index == selected
            Box(
                Modifier.weight(1f)
                    .clip(RoundedCornerShape(11.dp))
                    .background(if (active) GervizColors.SurfaceElevated else Color.Transparent)
                    .clickable { onSelect(index) }
                    .padding(vertical = 9.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    label,
                    style = MaterialTheme.typography.labelMedium,
                    color = if (active) GervizColors.GoldHighlight else GervizColors.TextMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

@Composable
fun SearchField(query: String, onQuery: (String) -> Unit, placeholder: String) {
    OutlinedTextField(
        value = query,
        onValueChange = onQuery,
        modifier = Modifier.fillMaxWidth(),
        placeholder = { Text(placeholder, color = GervizColors.TextMuted) },
        singleLine = true,
        shape = RoundedCornerShape(GervizRadius.Control),
        colors = fieldColors()
    )
}

@Composable
fun GervizTextField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    singleLine: Boolean = true,
    minLines: Int = 1,
    enabled: Boolean = true
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = modifier.fillMaxWidth(),
        label = { Text(label, color = GervizColors.TextSecondary) },
        placeholder = placeholder?.let { { Text(it, color = GervizColors.TextMuted) } },
        singleLine = singleLine,
        minLines = minLines,
        enabled = enabled,
        shape = RoundedCornerShape(GervizRadius.Control),
        colors = fieldColors()
    )
}

@Composable
fun fieldColors() = OutlinedTextFieldDefaults.colors(
    focusedTextColor = GervizColors.TextPrimary,
    unfocusedTextColor = GervizColors.TextPrimary,
    disabledTextColor = GervizColors.TextMuted,
    cursorColor = GervizColors.GoldAccent,
    focusedBorderColor = GervizColors.CopperPrimary,
    unfocusedBorderColor = GervizColors.BorderSubtle,
    focusedContainerColor = GervizColors.SurfacePrimary,
    unfocusedContainerColor = GervizColors.SurfacePrimary,
    disabledContainerColor = GervizColors.BackgroundSecondary,
    focusedLabelColor = GervizColors.GoldAccent,
    unfocusedLabelColor = GervizColors.TextSecondary
)

@Composable
fun MetricTile(label: String, value: String, hint: String? = null, modifier: Modifier = Modifier) {
    Column(
        modifier
            .clip(RoundedCornerShape(GervizRadius.Panel))
            .background(GervizColors.SurfacePrimary)
            .border(1.dp, GervizColors.BorderSubtle, RoundedCornerShape(GervizRadius.Panel))
            .padding(12.dp)
    ) {
        Text(value, style = MaterialTheme.typography.headlineSmall, color = GervizColors.GoldHighlight)
        Text(label, style = MaterialTheme.typography.labelSmall, color = GervizColors.TextSecondary)
        if (hint != null) Text(hint, style = MaterialTheme.typography.labelSmall, color = GervizColors.TextMuted)
    }
}

@Composable
fun ModuleTile(
    icon: ImageVector,
    title: String,
    subtitle: String,
    trailing: (@Composable () -> Unit)? = null,
    onClick: () -> Unit
) {
    Row(
        Modifier.fillMaxWidth()
            .clip(RoundedCornerShape(GervizRadius.Panel))
            .clickable { onClick() }
            .padding(vertical = 11.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            Modifier.size(38.dp).clip(RoundedCornerShape(12.dp))
                .background(GervizColors.SurfaceElevated)
                .border(1.dp, GervizColors.BorderSubtle, RoundedCornerShape(12.dp)),
            contentAlignment = Alignment.Center
        ) { Icon(icon, contentDescription = null, tint = GervizColors.GoldAccent, modifier = Modifier.size(19.dp)) }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleSmall, color = GervizColors.TextPrimary)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = GervizColors.TextMuted)
        }
        trailing?.invoke()
    }
}

@Composable
fun ConfirmDialog(
    title: String,
    message: String,
    confirmLabel: String,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    danger: Boolean = false
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = GervizColors.SurfacePrimary,
        title = { Text(title, style = MaterialTheme.typography.titleLarge, color = GervizColors.TextPrimary) },
        text = { Text(message, style = MaterialTheme.typography.bodyMedium, color = GervizColors.TextSecondary) },
        confirmButton = {
            TextButton(onClick = onConfirm) {
                Text(confirmLabel, color = if (danger) GervizColors.Error else GervizColors.GoldAccent, fontWeight = FontWeight.SemiBold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text(tr("Cancel", "إلغاء"), color = GervizColors.TextMuted) }
        }
    )
}

@Composable
fun DividerLine(modifier: Modifier = Modifier) {
    HorizontalDivider(modifier.padding(vertical = 6.dp), color = GervizColors.BorderSubtle, thickness = 1.dp)
}
