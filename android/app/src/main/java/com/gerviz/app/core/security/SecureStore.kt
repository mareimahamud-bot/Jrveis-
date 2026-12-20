package com.gerviz.app.core.security
import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
/** API keys + session token: Android Keystore-backed encrypted storage. Values are never logged or shown after save. */
class SecureStore(context: Context) {
    private val prefs = EncryptedSharedPreferences.create(context, "gerviz_secure",
        MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM)
    fun putApiKey(provider: String, key: String) = prefs.edit().putString("key_$provider", key).apply()
    fun hasApiKey(provider: String) = !prefs.getString("key_$provider", null).isNullOrBlank()
    fun maskedApiKey(provider: String): String {
        val k = prefs.getString("key_$provider", null) ?: return "Not set"
        return if (k.length > 8) k.take(3) + "••••••••" + k.takeLast(4) else "••••••••" }
    fun deleteApiKey(provider: String) = prefs.edit().remove("key_$provider").apply()
    fun apiKey(provider: String): String? = prefs.getString("key_$provider", null) // internal use only
    var sessionToken: String? get() = prefs.getString("session", null)
        set(v) { prefs.edit().putString("session", v).apply() }
    var baseUrl: String get() = prefs.getString("base_url", "") ?: ""
        set(v) { prefs.edit().putString("base_url", v.trim()).apply() }
}
