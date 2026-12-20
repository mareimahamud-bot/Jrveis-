# Implementation status — what is real, what is UI only

## Real (works in the APK)
- Design system: tokens, typography, components, nine-state animated orb (Canvas).
- Navigation: 5 bottom tabs + 20+ secondary routes, deep-link-ready route constants.
- Language: English/Arabic switch persisted, full RTL mirroring, bilingual strings on every screen.
- Onboarding flow with real runtime permission requests (microphone, notifications).
- Encrypted storage: backend URL, session token and API keys via Android Keystore
  (`EncryptedSharedPreferences`, AES-256-GCM).
- Network layer against the verified API map (`docs/API_MAPPING.md`): health, login, register,
  me, chat, conversations, agents, tasks, projects, memory, notifications, model providers.
  Sign-in, chat send, task create, health test and provider list call these when a backend URL is set.
- Destructive actions (rollback, deploy, delete, disconnect, clear context) always pass through a
  confirmation dialog.

## UI only (needs the backend)
- Agent status, performance, activity and history: `/api/v1/agents`, `/agents/status`,
  `/agents/departments`.
- Development workspace: project explorer, code view, terminal, logs, build/deploy, change
  approval, rollback. The app never runs shell commands or edits files locally.
- Integrations: connect/disconnect and permission toggles.
- Automation: workflow creation/activation and execution logs.
- Memory: persistence, editing, removal and retention policy.
- Files: upload, preview rendering, sharing, deletion.
- Notifications: live feed and push delivery.
- Billing/subscription/usage, device sessions, account deletion, app lock, voice capture and TTS.

## Known gaps
- No emulator or device in the build sandbox: runtime layout and RTL were not visually verified on
  a device. Build success is not a substitute for that.
- Voice capture and wake phrase are not implemented (backend speech services).
- Markdown rendering is deliberately minimal (fenced code blocks + paragraphs), not full CommonMark.
