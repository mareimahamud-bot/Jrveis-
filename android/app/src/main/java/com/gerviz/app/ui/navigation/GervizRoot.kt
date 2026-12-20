package com.gerviz.app.ui.navigation

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Groups
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.TaskAlt
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.designsystem.GervizColors
import com.gerviz.app.core.designsystem.GervizTheme
import com.gerviz.app.core.i18n.tr
import com.gerviz.app.ui.screens.AccountScreen
import com.gerviz.app.ui.screens.AccessibilityScreen
import com.gerviz.app.ui.screens.AgentDetailScreen
import com.gerviz.app.ui.screens.AgentsScreen
import com.gerviz.app.ui.screens.AboutScreen
import com.gerviz.app.ui.screens.ApiKeysScreen
import com.gerviz.app.ui.screens.AuthScreen
import com.gerviz.app.ui.screens.BackendScreen
import com.gerviz.app.ui.screens.ChatThreadScreen
import com.gerviz.app.ui.screens.ConversationsScreen
import com.gerviz.app.ui.screens.DevProjectScreen
import com.gerviz.app.ui.screens.DevWorkspaceScreen
import com.gerviz.app.ui.screens.DevicesScreen
import com.gerviz.app.ui.screens.FilePreviewScreen
import com.gerviz.app.ui.screens.FilesScreen
import com.gerviz.app.ui.screens.HelpScreen
import com.gerviz.app.ui.screens.HomeScreen
import com.gerviz.app.ui.screens.IntegrationDetailScreen
import com.gerviz.app.ui.screens.IntegrationsScreen
import com.gerviz.app.ui.screens.LanguageSettingsScreen
import com.gerviz.app.ui.screens.MemoryScreen
import com.gerviz.app.ui.screens.ModelsScreen
import com.gerviz.app.ui.screens.NotificationsScreen
import com.gerviz.app.ui.screens.PermissionsDeviceScreen
import com.gerviz.app.ui.screens.OnboardingScreen
import com.gerviz.app.ui.screens.PrivacyScreen
import com.gerviz.app.ui.screens.SecurityScreen
import com.gerviz.app.ui.screens.SettingsScreen
import com.gerviz.app.ui.screens.SplashScreen
import com.gerviz.app.ui.screens.SubscriptionScreen
import com.gerviz.app.ui.screens.TasksScreen
import com.gerviz.app.ui.screens.VoiceScreen
import com.gerviz.app.ui.screens.VoiceSettingsScreen
import com.gerviz.app.ui.screens.WorkflowDetailScreen

private data class Tab(val route: String, val icon: ImageVector, val en: String, val ar: String)

private val tabs = listOf(
    Tab(Routes.HOME, Icons.Filled.Home, "Home", "الرئيسية"),
    Tab(Routes.CHAT, Icons.Filled.Chat, "Chat", "المحادثة"),
    Tab(Routes.AGENTS, Icons.Filled.Groups, "Agents", "الوكلاء"),
    Tab(Routes.TASKS, Icons.Filled.TaskAlt, "Tasks", "المهام"),
    Tab(Routes.PROFILE, Icons.Filled.Person, "Profile", "الملف")
)

@Composable
fun GervizRoot(container: AppContainer) {
    val lang = container.langState.value
    var onboarded by remember { mutableStateOf(container.onboardingDone) }
    var showAuth by remember { mutableStateOf(!container.isSignedIn && container.onboardingDone) }
    var showSplash by remember { mutableStateOf(true) }

    GervizTheme(lang = lang) {
        when {
            showSplash -> SplashScreen { showSplash = false }
            !onboarded -> OnboardingScreen(container) {
                onboarded = true
                if (!container.isSignedIn) showAuth = true
            }
            showAuth -> AuthScreen(
                container = container,
                onDone = { showAuth = false },
                onBack = { showAuth = false }
            )
            else -> MainScaffold(container)
        }
    }
}

@Composable
private fun MainScaffold(container: AppContainer) {
    val nav = rememberNavController()
    val backStack by nav.currentBackStackEntryAsState()
    val route = backStack?.destination?.route
    val showBar = tabs.any { it.route == route }

    Scaffold(
        containerColor = GervizColors.BackgroundPrimary,
        bottomBar = {
            if (showBar) {
                NavigationBar(containerColor = GervizColors.BackgroundSecondary) {
                    tabs.forEach { tab ->
                        NavigationBarItem(
                            selected = route == tab.route,
                            onClick = {
                                nav.navigate(tab.route) {
                                    popUpTo(Routes.HOME) { saveState = true }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            },
                            icon = { Icon(tab.icon, contentDescription = tr(tab.en, tab.ar)) },
                            label = { Text(tr(tab.en, tab.ar)) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = GervizColors.GoldAccent,
                                selectedTextColor = GervizColors.GoldAccent,
                                indicatorColor = GervizColors.SurfaceElevated,
                                unselectedIconColor = GervizColors.TextMuted,
                                unselectedTextColor = GervizColors.TextMuted
                            )
                        )
                    }
                }
            }
        }
    ) { pad ->
        NavHost(navController = nav, startDestination = Routes.HOME, modifier = Modifier.padding(pad)) {
            composable(Routes.HOME) { HomeScreen(container) { route -> nav.go(route) } }
            composable(Routes.CHAT) { ChatThreadScreen(container, null) { nav.popBackStack() } }
            composable(Routes.AGENTS) { AgentsScreen(container) { id -> nav.navigate(Routes.agent(id)) } }
            composable(Routes.TASKS) { TasksScreen(container, { id -> nav.navigate(Routes.workflow(id)) }) }
            composable(Routes.PROFILE) { SettingsScreen(container) { route -> nav.go(route) } }

            composable(Routes.VOICE) {
                VoiceScreen({ nav.popBackStack() }, { nav.navigate(Routes.SETTINGS_VOICE) })
            }
            composable(
                route = Routes.CHAT_THREAD,
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { entry ->
                ChatThreadScreen(container, entry.arguments?.getString("id")) { nav.popBackStack() }
            }
            composable(Routes.CONVERSATIONS) {
                ConversationsScreen(container, { id -> nav.navigate(Routes.chatThread(id)) },
                    { nav.navigate(Routes.CHAT) }) { nav.popBackStack() }
            }
            composable(
                route = Routes.AGENT_DETAIL,
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { entry ->
                AgentDetailScreen(container, entry.arguments?.getString("id") ?: "", { nav.popBackStack() },
                    { nav.navigate(Routes.TASKS) })
            }
            composable(Routes.DEV) {
                DevWorkspaceScreen(container, { id -> nav.navigate(Routes.devProject(id)) }) { nav.popBackStack() }
            }
            composable(
                route = Routes.DEV_PROJECT,
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { entry ->
                DevProjectScreen(container, entry.arguments?.getString("id") ?: "", { nav.popBackStack() })
            }
            composable(Routes.INTEGRATIONS) {
                IntegrationsScreen(container, { id -> nav.navigate(Routes.integration(id)) }) { nav.popBackStack() }
            }
            composable(
                route = Routes.INTEGRATION_DETAIL,
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { entry ->
                IntegrationDetailScreen(container, entry.arguments?.getString("id") ?: "", { nav.popBackStack() })
            }
            composable(Routes.WORKFLOWS) {
                com.gerviz.app.ui.screens.TasksScreen(container, { id -> nav.navigate(Routes.workflow(id)) }) { nav.popBackStack() }
            }
            composable(
                route = Routes.WORKFLOW_DETAIL,
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { entry ->
                WorkflowDetailScreen(container, entry.arguments?.getString("id") ?: "", { nav.popBackStack() })
            }
            composable(Routes.MEMORY) { MemoryScreen(container) { nav.popBackStack() } }
            composable(Routes.FILES) {
                FilesScreen(container, { id -> nav.navigate(Routes.filePreview(id)) }) { nav.popBackStack() }
            }
            composable(
                route = Routes.FILE_PREVIEW,
                arguments = listOf(navArgument("id") { type = NavType.StringType })
            ) { entry ->
                FilePreviewScreen(container, entry.arguments?.getString("id") ?: "", { nav.popBackStack() })
            }
            composable(Routes.PERMISSIONS) { PermissionsDeviceScreen(container) { nav.popBackStack() } }
            composable(Routes.NOTIFICATIONS) { NotificationsScreen(container) { nav.popBackStack() } }

            composable(Routes.SETTINGS_ACCOUNT) {
                AccountScreen(container, { nav.popBackStack() }) {
                    nav.popBackStack(Routes.HOME, false)
                }
            }
            composable(Routes.SETTINGS_BACKEND) {
                BackendScreen(container, { nav.popBackStack() }) { nav.navigate(Routes.AUTH) }
            }
            composable(Routes.SETTINGS_LANGUAGE) { LanguageSettingsScreen(container) { nav.popBackStack() } }
            composable(Routes.SETTINGS_VOICE) { VoiceSettingsScreen(container) { nav.popBackStack() } }
            composable(Routes.SETTINGS_MODELS) { ModelsScreen(container) { nav.popBackStack() } }
            composable(Routes.SETTINGS_PRIVACY) { PrivacyScreen(container) { nav.popBackStack() } }
            composable(Routes.SETTINGS_SECURITY) {
                SecurityScreen(container, { nav.popBackStack() }) { nav.navigate(Routes.SETTINGS_KEYS) }
            }
            composable(Routes.SETTINGS_DEVICES) { DevicesScreen(container) { nav.popBackStack() } }
            composable(Routes.SETTINGS_KEYS) { ApiKeysScreen(container) { nav.popBackStack() } }
            composable(Routes.SETTINGS_SUBSCRIPTION) { SubscriptionScreen(container) { nav.popBackStack() } }
            composable(Routes.SETTINGS_ACCESSIBILITY) { AccessibilityScreen(container) { nav.popBackStack() } }
            composable(Routes.SETTINGS_HELP) { HelpScreen(container) { nav.popBackStack() } }
            composable(Routes.SETTINGS_ABOUT) { AboutScreen(container) { nav.popBackStack() } }
            composable(Routes.SETTINGS_NOTIFICATIONS) { NotificationsScreen(container) { nav.popBackStack() } }
            composable(Routes.AUTH) { AuthScreen(container, { nav.popBackStack() }, { nav.popBackStack() }) }
        }
    }
}

/** Navigate to a top-level route, or to the matching tab when the route is a tab. */
private fun androidx.navigation.NavHostController.go(route: String) {
    if (route == Routes.CHAT || route == Routes.AGENTS || route == Routes.TASKS || route == Routes.PROFILE) {
        navigate(route) {
            popUpTo(Routes.HOME) { saveState = true }
            launchSingleTop = true
            restoreState = true
        }
    } else {
        navigate(route)
    }
}
