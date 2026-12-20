package com.gerviz.app.ui.screens
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.designsystem.*
import com.gerviz.app.core.network.ChatRequest
import kotlinx.coroutines.launch
data class Msg(val text: String, val mine: Boolean)
@Composable fun ChatScreen(container: AppContainer) {
    var input by remember { mutableStateOf("") }; var busy by remember { mutableStateOf(false) }
    val messages = remember { mutableStateListOf(Msg("I am GERVIZ. Ask me anything, or delegate a task to an agent.", false)) }
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxSize().padding(16.dp)) {
        SectionTitle("AI Command Center")
        LazyColumn(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(messages) { m -> Row(Modifier.fillMaxWidth(), if (m.mine) Arrangement.End else Arrangement.Start) {
                GervizCard(Modifier.fillMaxWidth(.85f)) { Text(m.text) } } }
            if (busy) item { Row(verticalAlignment = Alignment.CenterVertically) {
                GervizOrb(OrbState.THINKING, Modifier.size(44.dp)); Text(" Thinking…", color = GervizColors.TextSecondary) } }
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(input, { input = it }, Modifier.weight(1f), placeholder = { Text("Message GERVIZ…") })
            IconButton({ val text = input.trim(); if (text.isEmpty()) return@IconButton
                messages.add(Msg(text, true)); input = ""
                val api = container.api()
                if (api == null) { messages.add(Msg("Backend is not connected yet. Add the backend URL in Profile → Settings, then sign in.", false)); return@IconButton }
                busy = true; scope.launch { try {
                    val r = api.chat(ChatRequest(text)); messages.add(Msg(r.reply ?: r.message ?: "(empty response)", false))
                } catch (e: Exception) { messages.add(Msg("Error: ${e.message}", false)) }; busy = false }
            }) { Icon(Icons.Filled.Send, "Send", tint = GervizColors.GoldAccent) } }
    }
}
