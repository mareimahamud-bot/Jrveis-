package com.gerviz.app.core.designsystem
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.*
import kotlin.math.*
enum class OrbState { IDLE, LISTENING, PROCESSING, THINKING, SPEAKING, EXECUTING, SUCCESS, ERROR, OFFLINE }
/**
 * Real-time animated holographic orb (Canvas, 60fps). [audioLevel] 0f..1f from microphone
 * amplitude (listening) or TTS output level (speaking) for synchronized reaction.
 */
@Composable fun GervizOrb(state: OrbState, modifier: Modifier = Modifier, audioLevel: Float = 0f) {
    val transition = rememberInfiniteTransition(label = "orb")
    val speed = when (state) { OrbState.PROCESSING, OrbState.EXECUTING -> 1400; OrbState.THINKING -> 2200; else -> 3600 }
    val angle by transition.animateFloat(0f, 360f, infiniteRepeatable(tween(speed, easing = LinearEasing)), label = "rot")
    val pulse by transition.animateFloat(0.94f, 1.06f, infiniteRepeatable(tween(1800, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "pulse")
    val core = when (state) {
        OrbState.SUCCESS -> GervizColors.Success; OrbState.ERROR -> GervizColors.Error
        OrbState.OFFLINE -> GervizColors.TextMuted; else -> GervizColors.GoldAccent }
    Canvas(modifier) {
        val c = center; val base = size.minDimension / 2f
        val react = 1f + audioLevel.coerceIn(0f, 1f) * 0.18f
        // atmospheric glow
        drawCircle(Brush.radialGradient(listOf(core.copy(alpha = .45f), Color.Transparent), c, base * 1.9f), base * 1.9f, c)
        // listening rings
        if (state == OrbState.LISTENING || state == OrbState.SPEAKING) repeat(3) { i ->
            drawCircle(core.copy(alpha = .35f - i * .1f), base * (0.72f + i * .16f) * react, c, style = androidx.compose.ui.graphics.drawscope.Stroke(2f)) }
        // layered translucent sphere
        drawCircle(Brush.radialGradient(listOf(GervizColors.GoldHighlight, GervizColors.SoftOrange, GervizColors.CopperPrimary, Color(0xFF3A1D0B)), Offset(c.x - base*.25f, c.y - base*.3f), base), base * .68f * pulse * react, c)
        drawCircle(Brush.radialGradient(listOf(Color.White.copy(alpha=.5f), Color.Transparent), Offset(c.x-base*.28f, c.y-base*.34f), base*.4f), base*.4f, Offset(c.x-base*.2f, c.y-base*.26f))
        // orbiting energy particles
        repeat(28) { i ->
            val a = Math.toRadians((angle + i * 12.85).toDouble()); val r = base * (0.78f + 0.08f * sin(i * 1.7))
            drawCircle(GervizColors.GoldHighlight.copy(alpha = .8f), 2.2f, Offset(c.x + (r * cos(a)).toFloat(), c.y + (r * sin(a) * .42).toFloat())) }
        // internal energy arc
        drawArc(core.copy(alpha=.9f), angle, 110f, false, Offset(c.x-base*.52f, c.y-base*.52f),
            androidx.compose.ui.geometry.Size(base*1.04f, base*1.04f), style = androidx.compose.ui.graphics.drawscope.Stroke(3f, cap = StrokeCap.Round))
    }
}
