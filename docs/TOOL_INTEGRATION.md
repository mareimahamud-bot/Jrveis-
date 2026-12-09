# Tool & Integration System

## Components
- **Tool Registry** (`src/tools/tool-registry.ts`): local/runtime tools (workspace, sandbox runner, web search, browser automation, STT/TTS, etc.)
- **Integration Registry** (`src/integrations/integration-registry.ts`): external services (GitHub, Gmail, Drive, Calendar, Slack, etc.)
- **Connection records** (`IntegrationConnection` table): per-user connection status and secret reference

## Important security rule
The backend stores only `credentialsRef` (reference to a secret manager/vault entry), never raw OAuth tokens/API secrets in the integration connection record.

## Connection flow (intended)
1. JARVIS detects missing tool/integration during planning.
2. JARVIS returns missing capability and asks user to connect/authorize.
3. User/admin configures credentials in secret manager and creates connection record.
4. Health check validates connectivity.
5. Workflow resumes.

## Current status
- Registry/catalog endpoints are implemented.
- Connection endpoint records metadata and `credentialsRef`.
- Actual provider OAuth flows and tool execution adapters are phase-next and require environment credentials.

## API
- `GET /api/v1/tools`
- `GET /api/v1/integrations`
- `POST /api/v1/integrations/:id/connect`
- `GET /api/v1/integrations/connections/me`

## Adding a tool/integration
1. Add definition to registry
2. Define input/output schema and permission scopes
3. Implement adapter with timeout/retry/error handling
4. Add audit logging and approval gates for sensitive actions
5. Add tests and docs
