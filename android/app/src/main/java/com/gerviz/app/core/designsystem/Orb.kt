package com.gerviz.app.core.designsystem

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import com.gerviz.app.core.i18n.Lang
import kotlin.math.cos
import kotlin.math.sin

/** The nine orb states from brief section 4. */
enum class OrbState { IDLE, LISTENING, PROCESSING, THINKING, SPEAKING, EXECUTING, SUCCESS, ERROR, OFFLINE }

fun OrbState.label(lang: Lang): String = when (this) {
    OrbState.IDLE -> if (lang == Lang.AR) "خامل" else "Idle"
    OrbState.LISTENING -> if (lang == Lang.AR) "يستمع" else "Listening"
    OrbState.PROCESSING -> if (lang == Lang.AR) "يعالج" else "Processing"
    OrbState.THINKING -> if (lang == Lang.AR) "يفكر" else "Thinking"
    OrbState.SPEAKING -> if (lang == Lang.AR) "يتحدث" else "Speaking"
    OrbState.EXECUTING -> if (lang == Lang.AR) "ينفّذ" else "Executing"
    OrbState.SUCCESS -> if (lang == Lang.AR) "نجح" else "Success"
    OrbState.ERROR -> if (lang == Lang.AR) "خطأ" else "Error"
    OrbState.OFFLINE -> if (lang == Lang.AR) "غير متصل" else "Offline"
}

/**
 * Real-time animated holographic orb (Canvas). [audioLevel] 0f..1f comes from microphone
 * amplitude (listening) or TTS output level (speaking) once the backend/voice layer is wired.
 * Pure UI: no audio is captured here.
 */
@Composable
fun GervizOrb(state: OrbState, modifier: Modifier = Modifier, audioLevel: Float = 0f) {
    val transition = rememberInfiniteTransition(label = "orb")
    val spinSpeed = when (state) {
        OrbState.PROCESSING -> 1500
        OrbState.EXECUTING -> 1100
        OrbState.THINKING -> 2400
        else -> 4200
    }
    val angle by transition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(spinSpeed, easing = LinearEasing)),
        label = "rot"
    )
    val pulse by transition.animateFloat(
        initialValue = 0.94f,
        targetValue = 1.06f,
        animationSpec = infiniteRepeatable(
            tween(if (state == OrbState.OFFLINE) 4200 else 1900, easing = FastOutSlowInEasing),
            RepeatMode.Reverse
        ),
        label = "pulse"
    )
    val wave by transition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(tween(1600, easing = LinearEasing)),
        label = "wave"
    )
    val core = when (state) {
        OrbState.SUCCESS -> GervizColors.Success
        OrbState.ERROR -> GervizColors.Error
        OrbState.OFFLINE -> GervizColors.TextMuted
        OrbState.EXECUTING -> GervizColors.GoldHighlight
        else -> GervizColors.GoldAccent
    }
    val intensity = when (state) {
        OrbState.OFFLINE -> 0.10f
        OrbState.IDLE -> 0.30f
        OrbState.THINKING -> 0.38f
        OrbState.PROCESSING -> 0.42f
        OrbState.LISTENING -> 0.46f
        OrbState.SPEAKING -> 0.46f
        OrbState.EXECUTING -> 0.62f
        OrbState.SUCCESS -> 0.40f
        OrbState.ERROR -> 0.36f
    }
    val level = audioLevel.coerceIn(0f, 1f)
    val react = 1f + level * 0.18f

    Canvas(modifier) {
        val c = center
        val base = size.minDimension / 2f

        // Atmospheric glow
        drawCircle(
            brush = Brush.radialGradient(
                listOf(core.copy(alpha = intensity), Color.Transparent),
                center = c,
                radius = base * 1.95f
            ),
            radius = base * 1.95f,
            center = c
        )

        when (state) {
            OrbState.LISTENING, OrbState.SPEAKING -> drawRings(c, base, core, react, wave, state)
            OrbState.THINKING -> drawThinkingRings(c, base, core, pulse)
            else -> Unit
        }

        // Layered translucent sphere: outer shell, core energy, specular highlight
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    GervizColors.GoldHighlight.copy(alpha = if (state == OrbState.OFFLINE) 0.35f else 1f),
                    GervizColors.SoftOrange,
                    GervizColors.CopperPrimary,
                    Color(0xFF3A1D0B)
                ),
                center = Offset(c.x - base * 0.25f, c.y - base * 0.30f),
                radius = base
            ),
            radius = base * 0.68f * pulse * react,
            center = c
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(core.copy(alpha = 0.55f), Color.Transparent),
                center = c,
                radius = base * 0.55f
            ),
            radius = base * 0.55f * pulse,
            center = c
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color.White.copy(alpha = 0.45f), Color.Transparent),
                center = Offset(c.x - base * 0.28f, c.y - base * 0.34f),
                radius = base * 0.40f
            ),
            radius = base * 0.40f,
            center = Offset(c.x - base * 0.20f, c.y - base * 0.26f)
        )

        // Orbiting energy particles (skipped when offline)
        if (state != OrbState.OFFLINE) {
            val count = if (state == OrbState.EXECUTING) 36 else 28
            repeat(count) { i ->
                val a = Math.toRadians((angle + i * (360.0 / count)).toDouble())
                val r = base * (0.78f + 0.08f * sin(i * 1.7))
                val alpha = if (state == OrbState.EXECUTING) 0.95f else 0.75f
                drawCircle(
                    color = GervizColors.GoldHighlight.copy(alpha = alpha),
                    radius = if (state == OrbState.EXECUTING) 2.6f else 2.1f,
                    center = Offset(c.x + (r * cos(a)).toFloat(), c.y + (r * sin(a) * 0.42f).toFloat())
                )
            }
        }

        // Internal energy arc(s)
        when (state) {
            OrbState.PROCESSING -> {
                drawArc(
                    color = core.copy(alpha = 0.95f),
                    startAngle = angle,
                    sweepAngle = 110f,
                    useCenter = false,
                    topLeft = Offset(c.x - base * 0.52f, c.y - base * 0.52f),
                    size = Size(base * 1.04f, base * 1.04f),
                    style = Stroke(width = 3f, cap = StrokeCap.Round)
                )
                drawArc(
                    color = GervizColors.CopperPrimary.copy(alpha = 0.7f),
                    startAngle = -angle * 1.4f,
                    sweepAngle = 70f,
                    useCenter = false,
                    topLeft = Offset(c.x - base * 0.44f, c.y - base * 0.44f),
                    size = Size(base * 0.88f, base * 0.88f),
                    style = Stroke(width = 2f, cap = StrokeCap.Round)
                )
            }
            OrbState.SUCCESS, OrbState.ERROR -> drawArc(
                color = core.copy(alpha = 0.9f),
                startAngle = -90f,
                sweepAngle = if (state == OrbState.SUCCESS) 360f else 300f,
                useCenter = false,
                topLeft = Offset(c.x - base * 0.52f, c.y - base * 0.52f),
                size = Size(base * 1.04f, base * 1.04f),
                style = Stroke(width = 2.5f, cap = StrokeCap.Round)
            )
            OrbState.EXECUTING -> drawArc(
                color = core.copy(alpha = 0.95f),
                startAngle = angle,
                sweepAngle = 150f,
                useCenter = false,
                topLeft = Offset(c.x - base * 0.54f, c.y - base * 0.54f),
                size = Size(base * 1.08f, base * 1.08f),
                style = Stroke(width = 3.5f, cap = StrokeCap.Round)
            )
            OrbState.OFFLINE -> drawArc(
                color = GervizColors.TextMuted.copy(alpha = 0.45f),
                startAngle = 0f,
                sweepAngle = 360f,
                useCenter = false,
                topLeft = Offset(c.x - base * 0.5f, c.y - base * 0.5f),
                size = Size(base, base),
                style = Stroke(width = 1.5f)
            )
            else -> drawArc(
                color = core.copy(alpha = 0.85f),
                startAngle = angle,
                sweepAngle = 90f,
                useCenter = false,
                topLeft = Offset(c.x - base * 0.52f, c.y - base * 0.52f),
                size = Size(base * 1.04f, base * 1.04f),
                style = Stroke(width = 2.5f, cap = StrokeCap.Round)
            )
        }

        // Speaking waveform around the lower hemisphere
        if (state == OrbState.SPEAKING) drawWaveform(c, base, core, level, wave)
    }
}

private fun DrawScope.drawRings(c: Offset, base: Float, core: Color, react: Float, wave: Float, state: OrbState) {
    repeat(3) { i ->
        val phase = (wave + i * 0.33f) % 1f
        val radius = base * (0.72f + phase * 0.55f) * react
        drawCircle(
            color = core.copy(alpha = (0.34f - i * 0.08f) * (1f - phase * 0.6f)),
            radius = radius,
            center = c,
            style = Stroke(width = if (state == OrbState.SPEAKING) 1.5f else 2f)
        )
    }
}

private fun DrawScope.drawThinkingRings(c: Offset, base: Float, core: Color, pulse: Float) {
    repeat(2) { i ->
        drawCircle(
            color = core.copy(alpha = 0.12f + 0.10f * (pulse - 0.94f) / 0.12f),
            radius = base * (0.82f + i * 0.12f),
            center = c,
            style = Stroke(width = 1.5f)
        )
    }
}

private fun DrawScope.drawWaveform(c: Offset, base: Float, core: Color, level: Float, wave: Float) {
    val bars = 18
    val radius = base * 0.92f
    repeat(bars) { i ->
        val t = i.toFloat() / (bars - 1)
        val angle = Math.toRadians((180.0 + t * 180.0))
        val amp = (0.12f + 0.55f * level) * (0.4f + 0.6f * sin((t * 6.0 + wave * 6.0)).toFloat().let { kotlin.math.abs(it) })
        val start = Offset(
            c.x + (radius * cos(angle)).toFloat(),
            c.y + (radius * sin(angle) * 0.9f).toFloat()
        )
        val end = Offset(
            c.x + ((radius + base * amp) * cos(angle)).toFloat(),
            c.y + ((radius + base * amp) * sin(angle) * 0.9f).toFloat()
        )
        drawLine(core.copy(alpha = 0.75f), start, end, strokeWidth = 3f, cap = StrokeCap.Round)
    }
}
