package com.gerviz.app.core.data

import android.content.Context
import android.content.SharedPreferences
import androidx.compose.runtime.mutableStateOf
import com.gerviz.app.core.i18n.Lang
import com.gerviz.app.core.network.ApiClient
import com.gerviz.app.core.security.SecureStore

class AppContainer(context: Context) {
    private val appContext = context.applicationContext
    val secureStore = SecureStore(appContext)

    /** Non-secret UI preferences (language, onboarding). Never used for keys or tokens. */
    val prefs: SharedPreferences = appContext.getSharedPreferences("gerviz_ui", Context.MODE_PRIVATE)

    /** Observed by the root composable so a language change re-themes the whole app instantly. */
    val langState = mutableStateOf(Lang.fromCode(prefs.getString("lang", Lang.EN.code)))

    var lang: Lang
        get() = langState.value
        set(value) {
            langState.value = value
            prefs.edit().putString("lang", value.code).apply()
        }

    var onboardingDone: Boolean
        get() = prefs.getBoolean("onboarding_done", false)
        set(value) { prefs.edit().putBoolean("onboarding_done", value).apply() }

    var displayName: String
        get() = prefs.getString("display_name", "") ?: ""
        set(value) { prefs.edit().putString("display_name", value.trim()).apply() }

    fun api() = ApiClient.create(secureStore.baseUrl) { secureStore.sessionToken }

    val isBackendConfigured get() = secureStore.baseUrl.isNotBlank()
    val isSignedIn get() = !secureStore.sessionToken.isNullOrBlank()
}
