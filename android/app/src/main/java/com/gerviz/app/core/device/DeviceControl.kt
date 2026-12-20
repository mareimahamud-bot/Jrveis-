package com.gerviz.app.core.device
import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.util.concurrent.atomic.AtomicReference

enum class DeviceAction { OPEN_APP, TAP_TEXT, TYPE_TEXT, SCROLL_DOWN, SCROLL_UP, BACK, HOME, READ_SCREEN }
data class DeviceCommand(val action: DeviceAction, val argument: String = "", val requiresApproval: Boolean = true)
data class DeviceResult(val ok: Boolean, val message: String)

/** Bridge: UI must obtain explicit user approval before calling execute(). */
object DeviceControlBridge {
    val service = AtomicReference<GervizAccessibilityService?>(null)
    val isEnabled get() = service.get() != null
    fun openAccessibilitySettings(ctx: Context) {
        ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
    fun execute(cmd: DeviceCommand, approved: Boolean): DeviceResult {
        if (cmd.requiresApproval && !approved) return DeviceResult(false, "Approval required / يلزم موافقة المستخدم")
        val svc = service.get() ?: return DeviceResult(false, "Accessibility service not enabled / خدمة إمكانية الوصول غير مفعلة")
        return svc.perform(cmd)
    }
}

class GervizAccessibilityService : AccessibilityService() {
    override fun onServiceConnected() { DeviceControlBridge.service.set(this) }
    override fun onDestroy() { DeviceControlBridge.service.compareAndSet(this, null); super.onDestroy() }
    override fun onAccessibilityEvent(event: AccessibilityEvent?) {}
    override fun onInterrupt() {}
    fun perform(cmd: DeviceCommand): DeviceResult = try {
        when (cmd.action) {
            DeviceAction.BACK -> ok(performGlobalAction(GLOBAL_ACTION_BACK))
            DeviceAction.HOME -> ok(performGlobalAction(GLOBAL_ACTION_HOME))
            DeviceAction.SCROLL_DOWN -> ok(scroll(true))
            DeviceAction.SCROLL_UP -> ok(scroll(false))
            DeviceAction.OPEN_APP -> {
                val intent = packageManager.getLaunchIntentForPackage(cmd.argument)
                    ?: return DeviceResult(false, "App not found: ${cmd.argument}")
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(intent); DeviceResult(true, "Opened ${cmd.argument}")
            }
            DeviceAction.TAP_TEXT -> {
                val node = findByText(cmd.argument) ?: return DeviceResult(false, "Text not found: ${cmd.argument}")
                ok(clickNode(node))
            }
            DeviceAction.TYPE_TEXT -> {
                val node = rootInActiveWindow?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
                    ?: return DeviceResult(false, "No focused input field")
                val args = android.os.Bundle().apply { putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, cmd.argument) }
                ok(node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args))
            }
            DeviceAction.READ_SCREEN -> DeviceResult(true, collectText(rootInActiveWindow).take(4000))
        }
    } catch (e: Exception) { DeviceResult(false, e.message ?: "Device action failed") }
    private fun ok(v: Boolean) = DeviceResult(v, if (v) "Done" else "Action not performed")
    private fun findByText(text: String): AccessibilityNodeInfo? =
        rootInActiveWindow?.findAccessibilityNodeInfosByText(text)?.firstOrNull()
    private fun clickNode(node: AccessibilityNodeInfo): Boolean {
        var n: AccessibilityNodeInfo? = node
        while (n != null) { if (n.isClickable) return n.performAction(AccessibilityNodeInfo.ACTION_CLICK); n = n.parent }
        return node.performAction(AccessibilityNodeInfo.ACTION_CLICK)
    }
    private fun scroll(down: Boolean): Boolean {
        val root = rootInActiveWindow ?: return false
        fun dfs(n: AccessibilityNodeInfo?): Boolean {
            if (n == null) return false
            if (n.isScrollable) return n.performAction(if (down) AccessibilityNodeInfo.ACTION_SCROLL_FORWARD else AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD)
            for (i in 0 until n.childCount) if (dfs(n.getChild(i))) return true
            return false
        }
        return dfs(root)
    }
    private fun collectText(n: AccessibilityNodeInfo?, depth: Int = 0): String {
        if (n == null || depth > 12) return ""
        val sb = StringBuilder()
        n.text?.let { sb.append(it).append("\n") }
        n.contentDescription?.let { sb.append(it).append("\n") }
        for (i in 0 until n.childCount) sb.append(collectText(n.getChild(i), depth + 1))
        return sb.toString()
    }
}
