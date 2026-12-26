# JRVEIS Plugin System (Muse-like connectors/skills)
Install a component = drop folder `plugins/<id>/` with `plugin.json` (id must match folder)
+ `index.mjs` exporting `{activate?, deactivate?, tools:{}, hooks:{}}`. Copy `plugins/_template/`.
Manifest: id, name, version (semver), description, permissions
(network|browser|email.read|email.send|fs.read|fs.write|exec|secrets), env[], tools[{id,approval}], hooks[].
State persists in `plugins/state.json`. Dangerous tools set `"approval":true` — invoke requires approved:true.
API (auth; enable/disable/discover = ADMIN):
GET /api/v1/plugins · POST /api/v1/plugins/discover · POST /api/v1/plugins/:id/enable|disable
POST /api/v1/plugins/:id/tools/:tool/invoke {args, approved}
## Bundled plugins
- hello: example (greet tool, onStart hook)
- browser: fetch (title+text), search (DuckDuckGo), screenshot/click (Playwright if installed:
  `npm i playwright && npx playwright install chromium`; approval-gated)
- email: status, send via Resend (RESEND_API_KEY + EMAIL_FROM, approval-gated),
  list/read via Gmail API (GMAIL_ACCESS_TOKEN). Unconfigured = explicit error, never fake success.
Security: local folders only (no remote code install), entry must stay inside plugin dir,
manifest-validated tools only, secrets via env only.

## Plugin Ecosystem (2026-12-26)
Store: web/plugins.html (Arabic RTL/English, search+categories) + GET /api/v1/plugin-store?q=&category=
Lifecycle: POST /api/v1/plugin-store/:id/install|uninstall|connect|disconnect (uninstall never deletes external data)
OAuth+PKCE: GET /api/v1/plugin-store/:id/oauth/start?redirectUri= ; exchange in ecosystem.oauthExchange (state verified)
Credentials: AES-256-GCM encrypted, PLUGIN_ENCRYPTION_KEY required, tokens never returned.
Recommend: POST /api/v1/plugins/recommend {text} (Arabic/English keywords, connect cards data)
Orchestrate: POST /api/v1/plugins/orchestrate {steps:[{pluginId,tool,args,approved}]} sequential, logs, partial results
Admin: GET /api/v1/plugins/logs|health, POST /api/v1/plugins/submit, GET/POST /api/v1/admin/plugins/reviews
Integrations (official APIs, token/OAuth, unconfigured=explicit error, never fake-connected):
gmail, google-calendar, google-drive, github, notion, slack, canva, web-search, browser, email, hello.
Planned catalog: docs/PLUGIN_CATALOG_PLANNED.md. DB models: Plugin/PluginTool/PluginInstallation/
PluginConnection/PluginExecutionLog/PluginReviewSubmission in prisma/schema.prisma (migrate on deploy).
Env needed per provider: GOOGLE_CLIENT_ID/SECRET, GITHUB_CLIENT_ID/SECRET, SLACK_*, CANVA_*,
or direct tokens GMAIL_ACCESS_TOKEN, GOOGLE_CALENDAR_ACCESS_TOKEN, GOOGLE_DRIVE_ACCESS_TOKEN,
GITHUB_TOKEN, NOTION_TOKEN, SLACK_TOKEN, CANVA_ACCESS_TOKEN. SDK: copy plugins/_template, manifest+tools.
