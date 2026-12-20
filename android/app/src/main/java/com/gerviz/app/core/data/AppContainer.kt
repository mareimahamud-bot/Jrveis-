package com.gerviz.app.core.data
import android.content.Context
import com.gerviz.app.core.network.ApiClient
import com.gerviz.app.core.security.SecureStore
class AppContainer(context: Context) {
    val secureStore = SecureStore(context)
    fun api() = ApiClient.create(secureStore.baseUrl) { secureStore.sessionToken }
    val isBackendConfigured get() = secureStore.baseUrl.isNotBlank()
}
