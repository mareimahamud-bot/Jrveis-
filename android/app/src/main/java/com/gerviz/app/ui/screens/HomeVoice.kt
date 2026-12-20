package com.gerviz.app.ui.screens
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.designsystem.*
@Composable fun HomeScreen(container: AppContainer, onVoice: () -> Unit, onChat: () -> Unit) {
    LazyColumn(Modifier.fillMaxSize().padding(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item { Text("Good evening, Mahamud", style = MaterialTheme.typography.headlineLarge)
            Text(if (container.isBackendConfigured) "Backend configured" else "Backend not connected — add URL in Profile",
                color = if (container.isBackendConfigured) GervizColors.Success else GervizColors.Warning) }
        item { Box(Modifier.fillMaxWidth(), Alignment.Center) {
            GervizOrb(OrbState.IDLE, Modifier.size(260.dp)) } }
        item { Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp)) {
            GervizButton("Talk to GERVIZ", onVoice, Modifier.weight(1f))
            OutlinedButton(onChat, Modifier.weight(1f).heightIn(min = 52.dp)) { Icon(Icons.Filled.Chat, null); Spacer(Modifier.width(8.dp)); Text("Chat") } } }
        item { SectionTitle("Quick commands") }
        items(listOf("Summarize my tasks", "Route a task to the best agent", "Review SARUR launch status", "Plan today")) { q ->
            GervizCard(Modifier.fillMaxWidth(), onChat) { Text(q) } }
        item { SectionTitle("Active agents") }
        item { GervizCard(Modifier.fillMaxWidth()) {
            Text("550 agents in JRVEIS registry · 50 innovation agents (Teams A–E)")
            Text("Live status loads from backend when connected.", color = GervizColors.TextSecondary) } }
    }
}
@Composable fun VoiceScreen(onBack: () -> Unit) {
    var state by remember { mutableStateOf(OrbState.LISTENING) }
    var transcript by remember { mutableStateOf("Listening… speak now") }
    Column(Modifier.fillMaxSize().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.fillMaxWidth()) { IconButton(onBack) { Icon(Icons.Filled.ArrowBack, "Back") } }
        Spacer(Modifier.height(24.dp))
        // audioLevel: feed from AudioRecord amplitude / TTS level in production wiring.
        GervizOrb(state, Modifier.size(320.dp), audioLevel = if (state == OrbState.LISTENING) .6f else .3f)
        Text(transcript, style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(20.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            GervizButton(if (state == OrbState.LISTENING) "Stop" else "Listen", {
                state = if (state == OrbState.LISTENING) OrbState.THINKING else OrbState.LISTENING
                transcript = if (state == OrbState.THINKING) "Thinking…" else "Listening… speak now" })
            OutlinedButton({ state = OrbState.IDLE; transcript = "Paused" }, Modifier.heightIn(min = 52.dp)) { Text("Pause") } }
        Text("Microphone permission is requested on first use. Voice uses backend speech services when connected.",
            color = GervizColors.TextMuted, modifier = Modifier.padding(top = 16.dp))
    }
}
