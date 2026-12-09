# Android Integration (Kotlin Client)

## Purpose
The backend is designed so a future Kotlin Android app can integrate without rebuilding backend logic.

## Backend responsibilities
- Auth, sessions, RBAC
- JARVIS chat/planning/task orchestration
- Provider secrets and external API calls
- Audit logging, approvals, notifications
- Device registration and command approval records

## Android client responsibilities
- Secure login/token storage (EncryptedSharedPreferences / Keystore)
- Microphone permission and recording UX
- Playback of TTS audio
- Device-side actions using official Android APIs and permissions
- Showing clear indicators when mic/camera/location/notification access is active
- Respecting OS restrictions and user consent

## Recommended Kotlin stack
- Kotlin + Coroutines + Flow
- Retrofit (REST) + OkHttp
- Socket.IO client (real-time events)
- Room (optional local cache)
- WorkManager (background sync)
- Encrypted storage for tokens

## Core flows

### 1. Auth
1. `POST /api/v1/auth/login`
2. Store access+refresh tokens securely
3. Refresh via `POST /api/v1/auth/refresh`
4. Logout via `POST /api/v1/auth/logout`

### 2. Chat with JARVIS
1. `POST /api/v1/jarvis/chat` with message
2. Render reply + plan + task status
3. Subscribe to Socket.IO for task updates

### 3. Voice
1. Request microphone permission
2. Record audio with visible indicator
3. Send to `POST /api/v1/voice/transcribe` (when configured)
4. Send transcript to JARVIS chat
5. Request TTS via `POST /api/v1/voice/synthesize` (when configured)

### 4. Device registration & commands
1. Register device: `POST /api/v1/devices/register`
2. Heartbeat: `POST /api/v1/devices/:id/heartbeat`
3. Request command: `POST /api/v1/devices/:id/commands`
4. Backend creates approval record (no direct execution)
5. After approval, Android client executes only permitted action via official API

## Permissions mapping (examples)
- Microphone: `RECORD_AUDIO`
- Notifications (read): `BIND_NOTIFICATION_LISTENER_SERVICE` (explicit user enablement)
- Files: Storage Access Framework / MediaStore pickers
- Exact alarms/reminders: appropriate Android alarm permissions
- Accessibility automation: AccessibilityService (explicit opt-in, policy-compliant only)

## Never do
- Never bypass Android permissions or biometric prompts
- Never capture audio/screen silently
- Never store provider API keys on device
- Never execute backend-requested actions without local permission/approval checks
- Never use AccessibilityService for prohibited automation

## Real-time event handling
Connect Socket.IO to `/ws` with auth token, then subscribe to project rooms for task progress and notifications.
