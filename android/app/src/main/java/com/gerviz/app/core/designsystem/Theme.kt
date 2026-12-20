package com.gerviz.app.core.designsystem

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import com.gerviz.app.core.i18n.Lang
import com.gerviz.app.core.i18n.LangHolder
import com.gerviz.app.core.i18n.LocalIsArabic
import com.gerviz.app.core.i18n.LocalLang

private val DarkScheme = darkColorScheme(
    primary = GervizColors.GoldAccent,
    onPrimary = Color(0xFF201106),
    primaryContainer = GervizColors.SurfaceElevated,
    onPrimaryContainer = GervizColors.GoldHighlight,
    secondary = GervizColors.CopperPrimary,
    onSecondary = GervizColors.TextPrimary,
    background = GervizColors.BackgroundPrimary,
    onBackground = GervizColors.TextPrimary,
    surface = GervizColors.SurfacePrimary,
    onSurface = GervizColors.TextPrimary,
    surfaceVariant = GervizColors.SurfaceElevated,
    onSurfaceVariant = GervizColors.TextSecondary,
    outline = GervizColors.BorderSubtle,
    outlineVariant = GervizColors.BorderSubtle,
    error = GervizColors.Error,
    onError = GervizColors.TextPrimary
)

/**
 * GERVIZ is a dark-only premium identity (brief section 3). Light theme is intentionally
 * not implemented and the app says so in Settings instead of pretending.
 */
@Composable
fun GervizTheme(lang: Lang = Lang.EN, content: @Composable () -> Unit) {
    val isArabic = lang == Lang.AR
    LangHolder.current = lang
    CompositionLocalProvider(
        LocalLang provides lang,
        LocalIsArabic provides isArabic,
        LocalLayoutDirection provides if (isArabic) LayoutDirection.Rtl else LayoutDirection.Ltr
    ) {
        MaterialTheme(
            colorScheme = DarkScheme,
            typography = gervizTypography(if (isArabic) ArabicFontFamily else LatinFontFamily),
            content = content
        )
    }
}

@Suppress("unused")
@Composable
fun isDarkUi() = isSystemInDarkTheme()
