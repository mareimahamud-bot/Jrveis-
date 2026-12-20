package com.gerviz.app.core.designsystem
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
private val DarkScheme = darkColorScheme(
    primary = GervizColors.GoldAccent, onPrimary = Color(0xFF201106),
    secondary = GervizColors.CopperPrimary, background = GervizColors.BackgroundPrimary,
    surface = GervizColors.SurfacePrimary, surfaceVariant = GervizColors.SurfaceElevated,
    onBackground = GervizColors.TextPrimary, onSurface = GervizColors.TextPrimary,
    onSurfaceVariant = GervizColors.TextSecondary, outline = GervizColors.BorderSubtle,
    error = GervizColors.Error)
@Composable fun GervizTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = DarkScheme, typography = GervizTypography, content = content)
}
