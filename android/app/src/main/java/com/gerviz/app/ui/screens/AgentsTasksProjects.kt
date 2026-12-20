package com.gerviz.app.ui.screens
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.*
import com.gerviz.app.core.designsystem.*
import kotlinx.coroutines.launch
@Composable fun AgentsScreen(container: AppContainer) {
    var query by remember { mutableStateOf("") }
    val list = AgentCatalog.innovation50.filter { it.name.contains(query, true) || it.team.contains(query, true) }
    Column(Modifier.fillMaxSize().padding(16.dp)) {
        SectionTitle("Agent Center")
        Text("50 innovation agents · 550 total in JRVEIS registry", color = GervizColors.TextSecondary)
        OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth().padding(vertical = 12.dp),
            placeholder = { Text("Search agents or teams…") }, singleLine = true)
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            items(list) { a -> GervizCard(Modifier.fillMaxWidth()) {
                Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) { Text(a.name, style = MaterialTheme.typography.titleLarge)
                        Text("${a.id} · ${a.team}", color = GervizColors.TextSecondary) }
                    StatusPill(a.status) } } }
        }
    }
}
@Composable fun TasksScreen(container: AppContainer) {
    var title by remember { mutableStateOf("") }; var note by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxSize().padding(16.dp)) {
        SectionTitle("Tasks & Automation")
        if (!container.isBackendConfigured) EmptyState("Backend not connected", "Connect the JRVEIS backend in Profile to load real tasks.")
        OutlinedTextField(title, { title = it }, Modifier.fillMaxWidth(), label = { Text("New task for an agent") })
        Spacer(Modifier.height(10.dp))
        GervizButton("Create task", {
            val api = container.api(); if (api == null) { note = "Configure backend URL first."; return@GervizButton }
            scope.launch { note = try { api.createTask(mapOf("title" to title)); "Task created." }
                catch (e: Exception) { "Error: ${e.message}" } } }, Modifier.fillMaxWidth())
        note?.let { Text(it, Modifier.padding(top = 10.dp), color = GervizColors.TextSecondary) }
    }
}
@Composable fun ProjectsScreen(container: AppContainer) {
    Column(Modifier.fillMaxSize().padding(16.dp)) {
        SectionTitle("Projects")
        listOf("SARUR" to "Freelance marketplace — launched 20 Dec 2026",
               "JRVEIS / GERVIZ" to "AI operating environment — 550 agents",
               "SUPER NOVA" to "Luxury perfumery storefront").forEach { (n, d) ->
            GervizCard(Modifier.fillMaxWidth().padding(bottom = 10.dp)) {
                Text(n, style = MaterialTheme.typography.titleLarge); Text(d, color = GervizColors.TextSecondary) } }
        if (!container.isBackendConfigured) Text("Live project data loads from backend when connected.", color = GervizColors.TextMuted)
    }
}
@Composable fun IntegrationsScreen(container: AppContainer) {
    Column(Modifier.fillMaxSize().padding(16.dp)) {
        SectionTitle("Tools & Integrations")
        listOf("GitHub", "Figma", "Vercel", "Neon", "PayPal", "Paymob", "Gmail", "Google Drive").forEach { name ->
            GervizCard(Modifier.fillMaxWidth().padding(bottom = 10.dp)) {
                Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                    Text(name, style = MaterialTheme.typography.titleLarge); StatusPill("Not connected", GervizColors.TextMuted) } } }
        Text("Only integrations actually connected in the backend are shown as connected.", color = GervizColors.TextMuted)
    }
}
