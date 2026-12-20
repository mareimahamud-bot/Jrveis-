package com.gerviz.app.core.designsystem

import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

// FINAL identity: cinematic black + copper/gold holographic orb. Do not replace with navy/cyan/violet.
// Tokens are exactly the ones in the GERVIZ brief (section 3) and docs/DESIGN_SYSTEM.md.
object GervizColors {
    val BackgroundPrimary = Color(0xFF080706)
    val BackgroundSecondary = Color(0xFF100D0A)
    val SurfacePrimary = Color(0xFF19130F)
    val SurfaceElevated = Color(0xFF241A13)
    val CopperPrimary = Color(0xFFC87535)
    val GoldAccent = Color(0xFFF4AD55)
    val GoldHighlight = Color(0xFFFFD18A)
    val SoftOrange = Color(0xFFE58B43)
    val TextPrimary = Color(0xFFFFF8F0)
    val TextSecondary = Color(0xFFB7A99A)
    val TextMuted = Color(0xFF776B60)
    val BorderSubtle = Color(0xFF38271B)
    val Success = Color(0xFF5EC99A)
    val Warning = Color(0xFFE9AE55)
    val Error = Color(0xFFE36D62)

    /** Atmospheric top light used behind the orb and on hero surfaces. */
    val HeroGlow = Brush.radialGradient(
        listOf(CopperPrimary.copy(alpha = 0.22f), Color.Transparent)
    )
    val CardSheen = Brush.verticalGradient(
        listOf(SurfaceElevated.copy(alpha = 0.55f), SurfacePrimary.copy(alpha = 0.15f))
    )
}

object GervizSpacing {
    val Screen = 20.dp
    val Section = 24.dp
    val Card = 16.dp
    val Item = 12.dp
    val Tight = 8.dp
    val Hair = 4.dp
}

object GervizRadius {
    val Card = 18.dp
    val Panel = 16.dp
    val Control = 14.dp
    val Pill = 50.dp
}
