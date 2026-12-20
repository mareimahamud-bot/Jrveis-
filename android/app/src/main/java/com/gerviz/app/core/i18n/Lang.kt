package com.gerviz.app.core.i18n

import androidx.compose.runtime.staticCompositionLocalOf

enum class Lang(val code: String) {
    EN("en"), AR("ar");

    companion object {
        fun fromCode(code: String?): Lang = if (code == "ar") AR else EN
    }
}

val LocalLang = staticCompositionLocalOf { Lang.EN }
val LocalIsArabic = staticCompositionLocalOf { false }

/**
 * The language currently being composed. Set once by GervizTheme so that [tr] can also be
 * called from coroutines and callbacks (where a @Composable lookup is not available).
 */
object LangHolder {
    @Volatile
    var current: Lang = Lang.EN
}

/** Bilingual string. Reads [LangHolder], so it is safe inside coroutines and click handlers. */
fun tr(en: String, ar: String): String = if (LangHolder.current == Lang.AR) ar else en

fun tr(lang: Lang, en: String, ar: String): String = if (lang == Lang.AR) ar else en
