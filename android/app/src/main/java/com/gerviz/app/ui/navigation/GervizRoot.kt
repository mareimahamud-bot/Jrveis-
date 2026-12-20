package com.gerviz.app.ui.navigation
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.compose.*
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.designsystem.GervizColors
import com.gerviz.app.ui.screens.*
sealed class Dest(val route: String, val label: String, val icon: ImageVector) {
    data object Home : Dest("home", "Home", Icons.Filled.Home)
    data object Chat : Dest("chat", "Chat", Icons.Filled.Chat)
    data object Agents : Dest("agents", "Agents", Icons.Filled.Groups)
    data object Tasks : Dest("tasks", "Tasks", Icons.Filled.TaskAlt)
    data object Profile : Dest("profile", "Profile", Icons.Filled.Person)
}
@Composable fun GervizRoot(container: AppContainer) {
    val nav = rememberNavController(); var started by remember { mutableStateOf(false) }
    if (!started) { SplashScreen { started = true }; return }
    val backStack by nav.currentBackStackEntryAsState(); val route = backStack?.destination?.route
    val tabs = listOf(Dest.Home, Dest.Chat, Dest.Agents, Dest.Tasks, Dest.Profile)
    Scaffold(containerColor = GervizColors.BackgroundPrimary, bottomBar = {
        NavigationBar(containerColor = GervizColors.BackgroundSecondary) {
            tabs.forEach { d -> NavigationBarItem(route == d.route,
                { nav.navigate(d.route) { popUpTo(Dest.Home.route) { saveState = true }; launchSingleTop = true; restoreState = true } },
                { Icon(d.icon, d.label) }, label = { Text(d.label) },
                colors = NavigationBarItemDefaults.colors(selectedIconColor = GervizColors.GoldAccent,
                    selectedTextColor = GervizColors.GoldAccent, indicatorColor = GervizColors.SurfaceElevated,
                    unselectedIconColor = GervizColors.TextMuted, unselectedTextColor = GervizColors.TextMuted)) } }
    }) { pad ->
        NavHost(nav, Dest.Home.route, Modifier.padding(pad)) {
            composable(Dest.Home.route) { HomeScreen(container, { nav.navigate("voice") }, { nav.navigate(Dest.Chat.route) }) }
            composable(Dest.Chat.route) { ChatScreen(container) }
            composable(Dest.Agents.route) { AgentsScreen(container) }
            composable(Dest.Tasks.route) { TasksScreen(container) }
            composable(Dest.Profile.route) { SettingsScreen(container, { nav.navigate("apikeys") }, { nav.navigate("projects") }, { nav.navigate("integrations") }, { nav.navigate("auth") }) }
            composable("voice") { VoiceScreen { nav.popBackStack() } }
            composable("auth") { AuthScreen(container) { nav.popBackStack() } }
            composable("apikeys") { ApiKeysScreen(container) { nav.popBackStack() } }
            composable("projects") { ProjectsScreen(container) }
            composable("integrations") { IntegrationsScreen(container) }
        }
    }
}
