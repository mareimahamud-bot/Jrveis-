# WhatsApp Bridge (JRVEIS)

Secure bridge so the owner can use JRVEIS from WhatsApp, including adding an API key.

## Safety
- Use a **separate dedicated bot number**. Unofficial WhatsApp Web bridges (e.g. OpenClaw) can get a number banned; the official alternative is WhatsApp Cloud API (Meta Business, separate number, token entered on the server only).
- Owner allowlist only (`WHATSAPP_OWNER_ALLOWLIST`), private chats only, groups rejected.
- A key sent over WhatsApp stays in chat history: **delete the message immediately** after the masked confirmation.

## /key command
`/key <gemini|openai|anthropic> <key>` — handled by `bridge/whatsapp/key-handler.mjs`: writes the key to `~/Jrveis-/.env` atomically with mode 0600, replies masked only, never logs the message. Then restart: `docker compose up -d api worker`. One key (e.g. Gemini) is enough to run all agents.

## Activation (owner steps)
1. Prepare a separate bot number.
2. On the VPS set in `.env`: `WHATSAPP_OWNER_ALLOWLIST=<owner number>` and `WHATSAPP_BRIDGE_ENABLED=true`.
3. Install OpenClaw and scan its QR from the bot number phone (or configure Cloud API webhook).
4. Route `/key ...` messages to the key handler, other messages to JRVEIS chat.
