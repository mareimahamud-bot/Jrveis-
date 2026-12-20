package com.gerviz.app.core.designsystem
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.unit.dp
@Composable fun GervizCard(modifier: Modifier = Modifier, onClick: (() -> Unit)? = null, content: @Composable ColumnScope.() -> Unit) {
    val shape = RoundedCornerShape(18.dp)
    Column(modifier.clip(shape).background(GervizColors.SurfacePrimary)
        .border(1.dp, GervizColors.BorderSubtle, shape)
        .then(if (onClick != null) Modifier.clickable { onClick() } else Modifier).padding(16.dp), content = content)
}
@Composable fun SectionTitle(text: String, modifier: Modifier = Modifier) =
    Text(text, modifier.padding(vertical = 8.dp), style = MaterialTheme.typography.titleLarge, color = GervizColors.TextPrimary)
@Composable fun StatusPill(text: String, color: androidx.compose.ui.graphics.Color = GervizColors.GoldAccent) {
    Box(Modifier.clip(RoundedCornerShape(50)).background(color.copy(alpha = .14f)).padding(horizontal = 10.dp, vertical = 4.dp)) {
        Text(text, color = color, style = MaterialTheme.typography.labelSmall) }
}
@Composable fun GervizButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true) =
    Button(onClick, modifier.heightIn(min = 52.dp), enabled = enabled, shape = RoundedCornerShape(16.dp),
        colors = ButtonDefaults.buttonColors(containerColor = GervizColors.CopperPrimary, contentColor = GervizColors.TextPrimary)) { Text(text) }
@Composable fun EmptyState(title: String, hint: String) = Column(Modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
    Text(title, style = MaterialTheme.typography.titleLarge); Text(hint, color = GervizColors.TextSecondary) }
