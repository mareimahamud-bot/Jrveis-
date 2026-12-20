package com.gerviz.app.ui.screens
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.designsystem.*
import kotlinx.coroutines.launch
@Composable fun SplashScreen(onDone: () -> Unit) {
    LaunchedEffect(Unit) { kotlinx.coroutines.delay(1600); onDone() }
    Column(Modifier.fillMaxSize(), Arrangement.Center, Alignment.CenterHorizontally) {
        GervizOrb(OrbState.THINKING, Modifier.size(240.dp))
        Text("GERVIZ", style = MaterialTheme.typography.displayLarge, color = GervizColors.GoldHighlight)
        Text("Intelligent personal AI operating environment", color = GervizColors.TextSecondary) }
}
@Composable fun AuthScreen(container: AppContainer, onDone: () -> Unit) {
    var email by remember { mutableStateOf("") }; var password by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }; var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxSize().padding(24.dp), Arrangement.Center) {
        GervizOrb(OrbState.IDLE, Modifier.size(140.dp).align(Alignment.CenterHorizontally))
        SectionTitle("Sign in to GERVIZ")
        if (!container.isBackendConfigured) Text("Backend URL is not configured yet. Add it in Profile → Settings first.",
            color = GervizColors.Warning)
        OutlinedTextField(email, { email = it }, Modifier.fillMaxWidth(), label = { Text("Email") }, singleLine = true)
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(password, { password = it }, Modifier.fillMaxWidth(), label = { Text("Password") },
            singleLine = true, visualTransformation = PasswordVisualTransformation())
        error?.let { Text(it, color = GervizColors.Error, modifier = Modifier.padding(top = 8.dp)) }
        Spacer(Modifier.height(20.dp))
        GervizButton(if (busy) "Signing in…" else "Sign in", {
            val api = container.api(); if (api == null) { error = "Configure backend URL first."; return@GervizButton }
            busy = true; scope.launch { try {
                val r = api.login(com.gerviz.app.core.network.LoginRequest(email.trim(), password))
                container.secureStore.sessionToken = r.token ?: r.accessToken; onDone()
            } catch (e: Exception) { error = e.message ?: "Login failed" }; busy = false } },
            Modifier.fillMaxWidth(), !busy)
    }
}
