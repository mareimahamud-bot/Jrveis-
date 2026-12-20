# Permissions & Phone Control / الأذونات والتحكم في الهاتف
- Runtime permissions: microphone, notifications, photos — requested in-app (Profile > Permissions & phone control).
- AccessibilityService `GervizAccessibilityService`: read screen, tap by text, type into focused field, scroll, back/home, open app by package.
- Safety: every device command requires explicit in-app approval dialog before execution; no silent control. User can disable anytime in Android Settings > Accessibility.
- Play policy note: Accessibility use must be declared; this is user-authorized automation, not credential harvesting. Do not use to bypass other apps' security.
- Backend: set JRVEIS base URL in Settings > Backend (e.g. https://your-host/ ), login, test via Permissions screen (GET health + health/ready). API keys stored encrypted (Keystore) in Settings > API Keys; keys never hardcoded.
- Figma UX: identity FINAL orange-gold orb on cinematic black; screens follow docs/FIGMA_ORGANIZATION.md + DESIGN_SYSTEM.md. Editable Figma file itself must be created in Figma from that spec (no Figma file generated here).
- Build APK: Android Studio > Build > Build APK(s), or `./gradlew assembleDebug` (needs JDK17 + Android SDK 35). Release AAB: `./gradlew bundleRelease` with signing config.
