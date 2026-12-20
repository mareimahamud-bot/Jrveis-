package com.gerviz.app.ui.screens
import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.gerviz.app.core.data.AppContainer
import com.gerviz.app.core.designsystem.*
import com.gerviz.app.core.device.*
import com.gerviz.app.core.i18n.tr
import kotlinx.coroutines.launch

@Composable
fun PermissionsDeviceScreen(container: AppContainer, onBack: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var refresh by remember { mutableIntStateOf(0) }
    var pending by remember { mutableStateOf<DeviceCommand?>(null) }
    var result by remember { mutableStateOf("") }
    var target by remember { mutableStateOf("") }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { refresh++ }
    fun granted(p: String) = ContextCompat.checkSelfPermission(ctx, p) == PackageManager.PERMISSION_GRANTED
    val perms = buildList {
        add(Manifest.permission.RECORD_AUDIO to tr("Microphone (voice)", "الميكروفون (الصوت)"))
        if (Build.VERSION.SDK_INT >= 33) add(Manifest.permission.POST_NOTIFICATIONS to tr("Notifications", "الإشعارات"))
        if (Build.VERSION.SDK_INT >= 33) add(Manifest.permission.READ_MEDIA_IMAGES to tr("Photos", "الصور"))
    }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
        GervizTopBar(tr("Permissions & Phone Control", "الأذونات والتحكم في الهاتف"), tr("Every sensitive action needs your approval", "كل إجراء حساس يحتاج موافقتك"), onBack)
        Column(Modifier.padding(GervizSpacing.Screen), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            key(refresh) {
                perms.forEach { (perm, label) ->
                    GervizCard {
                        Text(label, color = GervizColors.TextPrimary)
                        Text(if (granted(perm)) tr("Granted", "ممنوح") else tr("Not granted", "غير ممنوح"), color = GervizColors.TextSecondary)
                        if (!granted(perm)) Button(onClick = { launcher.launch(arrayOf(perm)) }) { Text(tr("Allow", "سماح")) }
                    }
                }
            }
            GervizCard {
                Text(tr("Accessibility control", "التحكم عبر إمكانية الوصول"), color = GervizColors.TextPrimary)
                Text(if (DeviceControlBridge.isEnabled) tr("Enabled", "مفعّل") else tr("Not enabled — enable GERVIZ in system Accessibility settings", "غير مفعّل — فعّل GERVIZ من إعدادات إمكانية الوصول"), color = GervizColors.TextSecondary)
                Button(onClick = { DeviceControlBridge.openAccessibilitySettings(ctx) }) { Text(tr("Open Accessibility settings", "فتح إعدادات إمكانية الوصول")) }
                OutlinedButton(onClick = { refresh++ }) { Text(tr("Refresh status", "تحديث الحالة")) }
            }
            GervizCard {
                Text(tr("Test device action (approval required)", "تجربة إجراء على الهاتف (بموافقة)"), color = GervizColors.TextPrimary)
                OutlinedTextField(target, { target = it }, label = { Text(tr("App package or text", "حزمة تطبيق أو نص")) }, modifier = Modifier.fillMaxWidth())
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = { pending = DeviceCommand(DeviceAction.OPEN_APP, target) }) { Text(tr("Open app", "فتح تطبيق")) }
                    Button(onClick = { pending = DeviceCommand(DeviceAction.TAP_TEXT, target) }) { Text(tr("Tap text", "النقر على نص")) }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { pending = DeviceCommand(DeviceAction.READ_SCREEN) }) { Text(tr("Read screen", "قراءة الشاشة")) }
                    OutlinedButton(onClick = { pending = DeviceCommand(DeviceAction.BACK) }) { Text(tr("Back", "رجوع")) }
                    OutlinedButton(onClick = { pending = DeviceCommand(DeviceAction.HOME) }) { Text(tr("Home", "الرئيسية")) }
                }
                if (result.isNotBlank()) Text(result, color = GervizColors.TextSecondary)
            }
            GervizCard {
                Text(tr("Backend connection", "الاتصال بالخادم الخلفي"), color = GervizColors.TextPrimary)
                Text(if (container.isBackendConfigured) tr("Configured", "مُهيأ") else tr("Not configured — set URL in Settings > Backend", "غير مُهيأ — ضع الرابط في الإعدادات > الخادم"), color = GervizColors.TextSecondary)
                Button(onClick = {
                    scope.launch {
                        result = try {
                            val api = container.api() ?: throw IllegalStateException("Backend not configured")
                            val h = api.health(); val r = api.healthReady()
                            "Health: $h\nReady: $r"
                        } catch (e: Exception) { "Backend error: ${e.message}" }
                    }
                }) { Text(tr("Test backend", "اختبار الخادم")) }
            }
        }
    }
    pending?.let { cmd ->
        AlertDialog(
            onDismissRequest = { pending = null },
            title = { Text(tr("Approve device action?", "الموافقة على إجراء الهاتف؟")) },
            text = { Text("${cmd.action} ${cmd.argument}") },
            confirmButton = { TextButton(onClick = { result = DeviceControlBridge.execute(cmd, approved = true).message; pending = null }) { Text(tr("Approve", "موافقة")) } },
            dismissButton = { TextButton(onClick = { pending = null }) { Text(tr("Cancel", "إلغاء")) } }
        )
    }
}
