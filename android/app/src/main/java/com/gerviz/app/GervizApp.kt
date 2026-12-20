package com.gerviz.app
import android.app.Application
import com.gerviz.app.core.data.AppContainer
class GervizApp : Application() { lateinit var container: AppContainer; override fun onCreate() { super.onCreate(); container = AppContainer(this) } }
