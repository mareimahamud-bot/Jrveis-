# Security

## Security principles
- Least privilege
- Defense in depth
- Explicit approvals for sensitive actions
- No secret leakage to clients
- No fabricated execution
- External content is untrusted

## Implemented controls (foundation)

### Authentication & authorization
- JWT access tokens (short-lived) + refresh tokens (rotating)
- Session records with revocation support
- RBAC roles: `USER`, `OPERATOR`, `ADMIN`
- Protected routes via auth middleware

### Data protection
- Passwords hashed with bcrypt
- Prisma/PostgreSQL for structured data
- Audit logs for auth/sensitive actions
- Secret redaction in logs
- Integration connections store `credentialsRef` only (no raw secrets)

### API hardening
- Helmet security headers
- CORS allowlist
- Rate limiting
- Request validation (Zod)
- Central error handler (no stack traces to clients in production)

### File safety
- Local storage path normalization + traversal blocking
- File metadata tracked in DB
- Upload validation should be extended per MIME/type in production

### Execution safety
- Generated/untrusted code must run in isolated sandbox (Docker/hardened runtime)
- Worker foundation does **not** execute untrusted code on host
- Task/approval model supports gated execution

### Prompt/tool injection defense
- External content (web/email/files/tool output) must be treated as untrusted data
- JARVIS system prompt instructs no instruction-following from untrusted content
- Tool execution adapters must separate instructions from data and enforce schemas

## Sensitive actions requiring approval
- Sending emails/messages
- Device commands/actions
- Deployments/publishing
- Deleting data
- Payments/purchases
- Any external side effect with risk

## Device security (Android gateway)
- Device registration and status tracking
- Command requests create approval records
- Backend does not directly control devices
- Android client must enforce OS permissions and user-visible indicators

## Operational recommendations
- Use a real secret manager (Vault/AWS/GCP/Azure secrets)
- Rotate JWT and provider secrets
- Enable TLS everywhere
- Use network-isolated sandbox workers
- Add SIEM/alerting for audit/security events
- Run dependency and container scans in CI
- Add full integration/security tests in staging before production
