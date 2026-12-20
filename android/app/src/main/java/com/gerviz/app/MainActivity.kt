package com.gerviz.app
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.gerviz.app.core.designsystem.GervizTheme
import com.gerviz.app.ui.navigation.GervizRoot
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) { super.onCreate(savedInstanceState); enableEdgeToEdge()
        val container = (application as GervizApp).container
        setContent { GervizTheme { GervizRoot(container) } } }
}
