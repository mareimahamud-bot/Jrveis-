# GERVIZ — Android front-end (JRVEIS)

Premium voice-first AI operating environment. **Final identity:** cinematic black + copper/gold
holographic orb (animated in real time, reacts to audio level). The navy/cyan palette from an
earlier prompt variant is explicitly overridden and is not used anywhere.

**This repository is the Android UI only.** The GERVIZ/JRVEIS backend already exists and is the
user's; nothing here mocks, simulates or bundles a backend.

## What is implemented (UI)

| Module | Screens | State |
| --- | --- | --- |
| Onboarding & auth | welcome, capabilities, language, permissions, privacy, personalisation, sign-in/register/recover | UI + real Keystore storage + real login call |
| Home — command center | greeting, orb, quick commands, activity, active agents, pending tasks, conversations, suggestions, modules | UI, preview data |
| Voice | immersive orb, listening/thinking/speaking states, pause/resume/interrupt, history | UI (capture + TTS are backend services) |
| Chat | conversation list + search, thread, markdown-lite + code blocks, copy/regenerate/share/edit/stop | UI + real `POST /jarvis/chat` when configured |
| Agent Center | 40 agents in 20 departments, collapsible directory, search + status filters, profile, capabilities, activity, permissions, history, assign task | UI, preview status |
| Development workspace | projects, explorer, read-only code view, terminal preview, logs, build/deploy status, change approval, rollback, version history | UI, destructive actions gated |
| Tools & integrations | marketplace with connected/available/disconnected/unavailable, permissions, connection history, API management | UI |
| Tasks & automation | overview, create task, priorities, timeline, workflow list, trigger/action builder, execution log, failure handling | UI + real `POST /tasks` when configured |
| Memory & knowledge | temporary vs persistent, categories, search, edit/remove, permissions, privacy controls | UI |
| Files | library, search, filters, preview, processing status, permissions | UI |
| Notifications | centre with categories, activity timeline, preferences | UI |
| Profile & settings | account, backend, language (real RTL), voice, models/providers, privacy, security, devices, API keys, subscription/usage, accessibility, help, about | UI + real Keystore |

Arabic and English are both complete, with a real in-app language switch that flips the whole app
to RTL (`LocalLayoutDirection`) without restarting. Palette tokens, typography (Manrope / IBM Plex
Sans Arabic / JetBrains Mono) and the nine orb states follow `docs/DESIGN_SYSTEM.md`.

Every screen states what is not connected. Preview content is labelled with a "preview" chip and a
note naming the endpoint that will replace it. Nothing is presented as live backend data.

## Build

```bash
# JDK 17 + Android SDK 35 are required (AGP 8.7.3)
./gradlew :app:assembleDebug
# output: app/build/outputs/apk/debug/app-debug.apk
```

Or open the folder in Android Studio (Hedgehog+), let Gradle sync, Run ▶.

In the app: **Profile → Backend connection** → paste your backend HTTPS URL → Save → Test → Sign in.
API keys live in **Profile → API keys** (Keystore-encrypted, masked, never logged).

## Honest status

- Compiles and packages a debug APK with `assembleDebug` (see `docs/IMPLEMENTATION_STATUS.md`).
- Not run on a physical device or emulator in the build sandbox, so runtime/visual QA is still yours.
- Backend behaviour is untested: no backend URL or credentials were provided.
- Figma file itself is not produced here; `docs/FIGMA_ORGANIZATION.md` is the page/component spec
  that the Compose code implements 1:1.


## Final: permissions & phone control
See docs/PERMISSIONS_DEVICE_CONTROL.md. Profile > Permissions & phone control.
