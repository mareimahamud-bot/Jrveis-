package com.gerviz.app.core.designsystem
import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
// Bundle Manrope (EN) + IBM Plex Sans Arabic (AR) in res/font and swap families here.
val GervizTypography = Typography(
    displayLarge = TextStyle(FontFamily.SansSerif, FontWeight.Light, 44.sp, 50.sp),
    headlineLarge = TextStyle(FontFamily.SansSerif, FontWeight.SemiBold, 30.sp, 36.sp),
    titleLarge = TextStyle(FontFamily.SansSerif, FontWeight.SemiBold, 20.sp, 26.sp),
    bodyLarge = TextStyle(FontFamily.SansSerif, FontWeight.Normal, 16.sp, 24.sp),
    bodyMedium = TextStyle(FontFamily.SansSerif, FontWeight.Normal, 14.sp, 20.sp),
    labelSmall = TextStyle(FontFamily.SansSerif, FontWeight.Medium, 11.sp, 14.sp))
