package com.gerviz.app.ui.screens
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.designsystem.*
import kotlinx.coroutines.launch
@Composable fun SettingsScreen(container: AppContainer, onKeys: () -> Unit, onProjects: () -> Unit,
                           onIntegrations: () -> Unit, onAuth: () -> Unit) {
    var baseUrl by remember { mutableStateOf(container.secureStore.baseUrl) }
    var saved by remember { mutableStateOf(false) }; var health by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxSize().padding(16.dp).verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp)) {
        SectionTitle("Profile & Settings")
        GervizCard(Modifier.fillMaxWidth()) {
            Text("Backend connection", style = MaterialTheme.typography.titleLarge)
            Text("JRVEIS backend URL (https). Stored encrypted on device.", color = GervizColors.TextSecondary)
            OutlinedTextField(baseUrl, { baseUrl = it; saved = false }, Modifier.fillMaxWidth().padding(top = 8.dp),
                placeholder = { Text("https://your-jrveis-backend.example") }, singleLine = true)
            Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                GervizButton("Save", { container.secureStore.baseUrl = baseUrl; saved = true })
                OutlinedButton({ scope.launch { health = try {
                    container.api()?.health()?.toString() ?: "Not configured" } catch (e: Exception) { "Error: ${e.message}" } } },
                    Modifier.heightIn(min = 52.dp)) { Text("Test connection") } }
            if (saved) Text("Saved.", color = GervizColors.Success)
            health?.let { Text(it, color = GervizColors.TextSecondary) } }
        GervizCard(Modifier.fillMaxWidth(), onAuth) { Text("Sign in", style = MaterialTheme.typography.titleLarge) }
        GervizCard(Modifier.fillMaxWidth(), onKeys) { Text("API Keys", style = MaterialTheme.typography.titleLarge)
            Text("Add model keys securely from this Android UI.", color = GervizColors.TextSecondary) }
        GervizCard(Modifier.fillMaxWidth(), onProjects) { Text("Projects", style = MaterialTheme.typography.titleLarge) }
        GervizCard(Modifier.fillMaxWidth(), onIntegrations) { Text("Integrations", style = MaterialTheme.typography.titleLarge) }
        GervizCard(Modifier.fillMaxWidth()) { Text("Language: English / العربية (RTL)", style = MaterialTheme.typography.titleLarge)
            Text("Change in Android system language or app locale settings.", color = GervizColors.TextSecondary) }
    }
}
@Composable fun ApiKeysScreen(container: AppContainer, onBack: () -> Unit) {
    val providers = listOf("OpenAI", "Anthropic", "Google Gemini", "OpenRouter")
    Column(Modifier.fillMaxSize().padding(16.dp).verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onBack) { Icon(Icons.Filled.ArrowBack, "Back") }; SectionTitle("API Keys") }
        Text("Keys are encrypted with Android Keystore, masked after saving, and never logged. " +
             "Before running a model, GERVIZ preflights model availability and quota for the key.",
            color = GervizColors.TextSecondary)
        providers.forEach { provider -> key(provider) { ApiKeyRow(container, provider) } }
    }
}
@Composable private fun ApiKeyRow(container: AppContainer, provider: String) {
    var input by remember { mutableStateOf("") }
    var masked by remember { mutableStateOf(container.secureStore.maskedApiKey(provider)) }
    GervizCard(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
            Text(provider, style = MaterialTheme.typography.titleLarge)
            StatusPill(if (container.secureStore.hasApiKey(provider)) "Saved" else "Not set",
                if (container.secureStore.hasApiKey(provider)) GervizColors.Success else GervizColors.TextMuted) }
        Text(masked, color = GervizColors.TextSecondary)
        OutlinedTextField(input, { input = it }, Modifier.fillMaxWidth().padding(top = 8.dp),
            label = { Text("Paste $provider key") }, singleLine = true,
            visualTransformation = PasswordVisualTransformation())
        Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            GervizButton("Save key", { if (input.isNotBlank()) {
                container.secureStore.putApiKey(provider, input.trim()); input = ""
                masked = container.secureStore.maskedApiKey(provider) } })
            OutlinedButton({ container.secureStore.deleteApiKey(provider); masked = "Not set" },
                Modifier.heightIn(min = 52.dp)) { Text("Delete") } }
    }
}
