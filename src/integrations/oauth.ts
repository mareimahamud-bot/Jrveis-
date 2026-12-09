import crypto from 'node:crypto';
import { env } from '../config/env';
import { FetchFn, ProviderError } from '../jarvis/voice/provider-error';

export type OAuthProvider = 'google' | 'slack' | 'github';

export interface OAuthClientConfig {
  provider: OAuthProvider;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  authorizeUrl: string;
  tokenUrl: string;
  scopes: string[];
}

export interface OAuthTokens {
  access_token: string;
  refresh_token?: string;
  token_type?: string;
  expires_in?: number;
  /** Epoch ms when the access token expires (computed at receipt). */
  expiresAt?: number;
  scope?: string;
}

export interface StatePayload {
  userId: string;
  integrationId: string;
  exp: number;
  nonce: string;
}

/** Google scopes cover Gmail + Drive + Calendar so one Google grant serves all three. */
export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/calendar.readonly',
];

export function getOAuthClientConfig(provider: OAuthProvider): OAuthClientConfig {
  switch (provider) {
    case 'google':
      return {
        provider,
        clientId: env.GOOGLE_CLIENT_ID ?? '',
        clientSecret: env.GOOGLE_CLIENT_SECRET ?? '',
        redirectUri: env.GOOGLE_REDIRECT_URI,
        authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
        tokenUrl: 'https://oauth2.googleapis.com/token',
        scopes: GOOGLE_SCOPES,
      };
    case 'slack':
      return {
        provider,
        clientId: env.SLACK_CLIENT_ID ?? '',
        clientSecret: env.SLACK_CLIENT_SECRET ?? '',
        redirectUri: env.SLACK_REDIRECT_URI,
        authorizeUrl: 'https://slack.com/oauth/v2/authorize',
        tokenUrl: 'https://slack.com/api/oauth.v2.access',
        scopes: ['channels:read', 'chat:write'],
      };
    case 'github':
      return {
        provider,
        clientId: env.GITHUB_CLIENT_ID ?? '',
        clientSecret: env.GITHUB_CLIENT_SECRET ?? '',
        redirectUri: env.GITHUB_REDIRECT_URI,
        authorizeUrl: 'https://github.com/login/oauth/authorize',
        tokenUrl: 'https://github.com/login/oauth/access_token',
        scopes: ['repo', 'read:user'],
      };
  }
}

export function isOAuthProvider(value: string): value is OAuthProvider {
  return value === 'google' || value === 'slack' || value === 'github';
}

/** Default integration id that a provider-level authorize flow stores under. */
export function defaultIntegrationId(provider: OAuthProvider): string {
  return provider === 'google' ? 'gmail' : provider;
}

/** Integration ids that share one provider's token (all use the same connection row lookup). */
export function integrationIdForProvider(provider: OAuthProvider, integrationId?: string): string {
  if (integrationId) return integrationId;
  return defaultIntegrationId(provider);
}

// ---------------------------------------------------------------------------
// Signed state token (stateless): HMAC-SHA256 over base64url(payload).
// ---------------------------------------------------------------------------

export function signState(
  secret: string,
  payload: { userId: string; integrationId: string; expiresInSeconds?: number },
): string {
  if (!secret) throw new ProviderError({ message: 'OAUTH_TOKEN_ENCRYPTION_KEY is not set; OAuth state cannot be signed.', statusCode: 503, code: 'not_configured', requiredConfig: ['OAUTH_TOKEN_ENCRYPTION_KEY'] });
  const full: StatePayload = {
    userId: payload.userId,
    integrationId: payload.integrationId,
    exp: Date.now() + (payload.expiresInSeconds ?? 600) * 1000,
    nonce: crypto.randomBytes(16).toString('hex'),
  };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyState(secret: string, token: string): StatePayload {
  if (!secret) throw new ProviderError({ message: 'OAUTH_TOKEN_ENCRYPTION_KEY is not set; OAuth state cannot be verified.', statusCode: 503, code: 'not_configured', requiredConfig: ['OAUTH_TOKEN_ENCRYPTION_KEY'] });
  const parts = token.split('.');
  if (parts.length !== 2) throw new ProviderError({ message: 'Invalid OAuth state token.', statusCode: 400, code: 'invalid_oauth_state' });
  const body = parts[0] as string;
  const sig = parts[1] as string;
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new ProviderError({ message: 'OAuth state signature mismatch.', statusCode: 400, code: 'invalid_oauth_state' });
  }
  let payload: StatePayload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as StatePayload;
  } catch {
    throw new ProviderError({ message: 'OAuth state payload is not valid JSON.', statusCode: 400, code: 'invalid_oauth_state' });
  }
  if (!payload.userId || !payload.integrationId || typeof payload.exp !== 'number') {
    throw new ProviderError({ message: 'OAuth state payload is incomplete.', statusCode: 400, code: 'invalid_oauth_state' });
  }
  if (Date.now() > payload.exp) {
    throw new ProviderError({ message: 'OAuth state has expired; restart the authorization flow.', statusCode: 400, code: 'invalid_oauth_state' });
  }
  return payload;
}

// ---------------------------------------------------------------------------
// Token encryption: AES-256-GCM. Key derivation accepts a 64-hex-char (32
// byte) key, a 32-char raw key, or any other string (SHA-256 hashed).
// ---------------------------------------------------------------------------

export function deriveEncryptionKey(rawKey: string): Buffer {
  if (!rawKey) {
    throw new ProviderError({ message: 'OAUTH_TOKEN_ENCRYPTION_KEY is not set; OAuth tokens cannot be encrypted. Set it to a random 32-byte hex value (openssl rand -hex 32).', statusCode: 503, code: 'not_configured', requiredConfig: ['OAUTH_TOKEN_ENCRYPTION_KEY'] });
  }
  if (/^[0-9a-fA-F]{64}$/.test(rawKey)) return Buffer.from(rawKey, 'hex');
  if (rawKey.length === 32) return Buffer.from(rawKey, 'utf8');
  return crypto.createHash('sha256').update(rawKey).digest();
}

/** Returns a JSON string: {iv, tag, data} all base64. Store it in metadata. */
export function encryptTokens(rawKey: string, tokens: OAuthTokens): string {
  const key = deriveEncryptionKey(rawKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(tokens), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: ciphertext.toString('base64'),
  });
}

export function decryptTokens(rawKey: string, blob: string): OAuthTokens {
  const key = deriveEncryptionKey(rawKey);
  let parsed: { iv: string; tag: string; data: string };
  try {
    parsed = JSON.parse(blob) as typeof parsed;
  } catch {
    throw new ProviderError({ message: 'Stored OAuth token blob is corrupt.', statusCode: 500, code: 'oauth_token_corrupt' });
  }
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(parsed.data, 'base64')),
      decipher.final(),
    ]);
    return JSON.parse(plaintext.toString('utf8')) as OAuthTokens;
  } catch {
    throw new ProviderError({ message: 'Stored OAuth tokens could not be decrypted (wrong key or tampered blob).', statusCode: 500, code: 'oauth_token_corrupt' });
  }
}

// ---------------------------------------------------------------------------
// Authorize URL + code exchange
// ---------------------------------------------------------------------------

export function buildAuthorizeUrl(
  provider: OAuthProvider,
  opts: { userId: string; integrationId: string; encryptionKey: string },
): string {
  const cfg = getOAuthClientConfig(provider);
  if (!cfg.clientId?.trim() || !cfg.clientSecret?.trim()) {
    throw new ProviderError({
      message: `${provider} OAuth is not configured. Set the ${provider.toUpperCase()}_CLIENT_ID and ${provider.toUpperCase()}_CLIENT_SECRET env vars.`,
      statusCode: 503,
      code: 'not_configured',
      requiredConfig: [`${provider.toUpperCase()}_CLIENT_ID`, `${provider.toUpperCase()}_CLIENT_SECRET`],
    });
  }
  const state = signState(opts.encryptionKey, { userId: opts.userId, integrationId: opts.integrationId });
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: 'code',
    scope: cfg.scopes.join(' '),
    state,
  });
  if (provider === 'google') {
    // offline access so a refresh_token is issued; consent forces re-issue.
    params.set('access_type', 'offline');
    params.set('prompt', 'consent');
  }
  return `${cfg.authorizeUrl}?${params.toString()}`;
}

async function postForm(
  url: string,
  body: Record<string, string>,
  fetchFn: FetchFn,
  extraHeaders: Record<string, string> = {},
): Promise<Response> {
  return fetchFn(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', ...extraHeaders },
    body: new URLSearchParams(body).toString(),
  });
}

/** Exchange an authorization code for tokens (real provider call). */
export async function exchangeCodeForTokens(
  provider: OAuthProvider,
  code: string,
  fetchFn: FetchFn = fetch,
): Promise<OAuthTokens> {
  const cfg = getOAuthClientConfig(provider);
  const res = await postForm(cfg.tokenUrl, {
    grant_type: 'authorization_code',
    code,
    redirect_uri: cfg.redirectUri,
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
  }, fetchFn);
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || data?.error || !data?.access_token) {
    const detail = data?.error_description ?? data?.error ?? `HTTP ${res.status}`;
    throw new ProviderError({ message: `${provider} token exchange failed: ${detail}`, statusCode: 502, code: 'provider_error' });
  }
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    token_type: data.token_type,
    expires_in: data.expires_in,
    expiresAt: typeof data.expires_in === 'number' ? Date.now() + data.expires_in * 1000 : undefined,
    scope: data.scope,
  };
}

/** Google refresh_token grant. Slack/GitHub do not issue refresh tokens. */
export async function refreshGoogleToken(
  refreshToken: string,
  fetchFn: FetchFn = fetch,
): Promise<OAuthTokens> {
  const cfg = getOAuthClientConfig('google');
  const res = await postForm(cfg.tokenUrl, {
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
  }, fetchFn);
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || data?.error || !data?.access_token) {
    const detail = data?.error_description ?? data?.error ?? `HTTP ${res.status}`;
    throw new ProviderError({ message: `Google token refresh failed: ${detail}`, statusCode: 502, code: 'provider_error' });
  }
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token ?? refreshToken,
    token_type: data.token_type,
    expires_in: data.expires_in,
    expiresAt: typeof data.expires_in === 'number' ? Date.now() + data.expires_in * 1000 : undefined,
    scope: data.scope,
  };
}

// ---------------------------------------------------------------------------
// Token store (injected so unit tests can stub it; routes pass Prisma).
// Stored shape in IntegrationConnection.metadata:
//   { oauth: { encrypted: <AES-256-GCM JSON blob>, provider, connectedAt, scopes } }
// ---------------------------------------------------------------------------

export interface StoredConnection {
  integrationId: string;
  provider: string;
  status: string;
  metadata: Record<string, unknown> | null;
}

export interface TokenStore {
  get(userId: string, integrationId: string): Promise<StoredConnection | null>;
  /** Persist (possibly refreshed) tokens for the user's connection. */
  save(userId: string, integrationId: string, provider: string, tokens: OAuthTokens, scopes: string[]): Promise<void>;
}

function readEncryptedBlob(conn: StoredConnection): string | null {
  const meta = conn.metadata as any;
  const blob = meta?.oauth?.encrypted;
  return typeof blob === 'string' && blob.length > 0 ? blob : null;
}

export function oauthNotConnected(integrationId: string): ProviderError {
  return new ProviderError({
    message: `No connected ${integrationId} account for this user. Complete the OAuth flow at /api/v1/oauth/<provider>/authorize first.`,
    statusCode: 503,
    code: 'oauth_not_connected',
    requiredConfig: ['OAuth connection'],
  });
}

/**
 * Load the caller's tokens, refreshing a Google access token when it is
 * expired (or expiring within 60s) and a refresh_token is stored. The
 * refreshed token is persisted back through the store.
 */
export async function getValidAccessToken(
  opts: {
    userId: string;
    integrationId: string;
    provider: OAuthProvider;
    store: TokenStore;
    encryptionKey: string;
    fetchFn?: FetchFn;
  },
): Promise<OAuthTokens> {
  const fetchFn = opts.fetchFn ?? fetch;
  const conn = await opts.store.get(opts.userId, opts.integrationId);
  if (!conn || conn.status !== 'CONNECTED') throw oauthNotConnected(opts.integrationId);
  const blob = readEncryptedBlob(conn);
  if (!blob) throw oauthNotConnected(opts.integrationId);
  const tokens = decryptTokens(opts.encryptionKey, blob);
  const expiringSoon = tokens.expiresAt ? tokens.expiresAt - Date.now() < 60_000 : false;
  if (opts.provider === 'google' && expiringSoon && tokens.refresh_token) {
    const refreshed = await refreshGoogleToken(tokens.refresh_token, fetchFn);
    await opts.store.save(opts.userId, opts.integrationId, opts.provider, refreshed, getOAuthClientConfig('google').scopes);
    return refreshed;
  }
  if (!tokens.access_token) throw oauthNotConnected(opts.integrationId);
  return tokens;
}

// ---------------------------------------------------------------------------
// Real provider operations (all scoped to the caller's own connection).
// ---------------------------------------------------------------------------

async function providerGet(
  url: string,
  accessToken: string,
  fetchFn: FetchFn,
  extraHeaders: Record<string, string> = {},
): Promise<any> {
  const res = await fetchFn(url, { headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json', ...extraHeaders } });
  if (res.status === 401) {
    throw new ProviderError({ message: 'Provider rejected the access token (401). Reconnect the integration.', statusCode: 502, code: 'oauth_token_invalid' });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new ProviderError({ message: `Provider request failed (HTTP ${res.status}): ${text.slice(0, 500)}`, statusCode: 502, code: 'provider_error' });
  }
  return res.json();
}

async function providerPost(
  url: string,
  accessToken: string,
  body: unknown,
  fetchFn: FetchFn,
): Promise<any> {
  const res = await fetchFn(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.status === 401) {
    throw new ProviderError({ message: 'Provider rejected the access token (401). Reconnect the integration.', statusCode: 502, code: 'oauth_token_invalid' });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new ProviderError({ message: `Provider request failed (HTTP ${res.status}): ${text.slice(0, 500)}`, statusCode: 502, code: 'provider_error' });
  }
  return res.json();
}

export interface OperationContext {
  userId: string;
  store: TokenStore;
  encryptionKey: string;
  fetchFn?: FetchFn;
}

async function googleTokens(ctx: OperationContext, integrationId: string): Promise<OAuthTokens> {
  return getValidAccessToken({ userId: ctx.userId, integrationId, provider: 'google', store: ctx.store, encryptionKey: ctx.encryptionKey, fetchFn: ctx.fetchFn ?? fetch });
}

/** Gmail: list messages (real Gmail API). */
export async function listGmailMessages(
  ctx: OperationContext,
  opts: { maxResults?: number; query?: string } = {},
): Promise<{ messages: Array<{ id: string; threadId?: string }>; resultSizeEstimate?: number }> {
  const tokens = await googleTokens(ctx, 'gmail');
  const params = new URLSearchParams({ maxResults: String(opts.maxResults ?? 10) });
  if (opts.query) params.set('q', opts.query);
  const data = await providerGet(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${params}`, tokens.access_token, ctx.fetchFn ?? fetch);
  return { messages: data?.messages ?? [], resultSizeEstimate: data?.resultSizeEstimate };
}

/** Gmail: send a message (real Gmail API, RFC 822 raw, base64url). */
export async function sendGmailMessage(
  ctx: OperationContext,
  opts: { to: string; subject: string; body: string },
): Promise<{ id: string; threadId?: string }> {
  const tokens = await googleTokens(ctx, 'gmail');
  const raw = Buffer.from(
    `To: ${opts.to}\r\nSubject: ${opts.subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${opts.body}`,
    'utf8',
  ).toString('base64url');
  const data = await providerPost('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', tokens.access_token, { raw }, ctx.fetchFn ?? fetch);
  if (!data?.id) throw new ProviderError({ message: 'Gmail send returned no message id.', statusCode: 502, code: 'provider_error' });
  return { id: data.id, threadId: data.threadId };
}

/** Google Drive: list files (real Drive API). */
export async function listDriveFiles(
  ctx: OperationContext,
  opts: { pageSize?: number; query?: string } = {},
): Promise<{ files: Array<{ id: string; name: string; mimeType?: string; modifiedTime?: string }> }> {
  const tokens = await googleTokens(ctx, 'google-drive');
  const params = new URLSearchParams({
    pageSize: String(opts.pageSize ?? 10),
    fields: 'files(id,name,mimeType,modifiedTime)',
  });
  if (opts.query) params.set('q', `name contains '${opts.query.replace(/'/g, "\\'")}'`);
  const data = await providerGet(`https://www.googleapis.com/drive/v3/files?${params}`, tokens.access_token, ctx.fetchFn ?? fetch);
  return { files: data?.files ?? [] };
}

/** Google Calendar: list events (real Calendar API). */
export async function listCalendarEvents(
  ctx: OperationContext,
  opts: { timeMin?: string; timeMax?: string; maxResults?: number } = {},
): Promise<{ events: Array<{ id?: string; summary?: string; start?: unknown; end?: unknown; status?: string }> }> {
  const tokens = await googleTokens(ctx, 'google-calendar');
  const params = new URLSearchParams({
    maxResults: String(opts.maxResults ?? 10),
    singleEvents: 'true',
    orderBy: 'startTime',
    timeMin: opts.timeMin ?? new Date().toISOString(),
  });
  if (opts.timeMax) params.set('timeMax', opts.timeMax);
  const data = await providerGet(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`, tokens.access_token, ctx.fetchFn ?? fetch);
  return { events: data?.items ?? [] };
}

async function githubTokens(ctx: OperationContext): Promise<OAuthTokens> {
  return getValidAccessToken({ userId: ctx.userId, integrationId: 'github', provider: 'github', store: ctx.store, encryptionKey: ctx.encryptionKey, fetchFn: ctx.fetchFn ?? fetch });
}

/** GitHub: list the authenticated user's repos (real GitHub API). */
export async function listGithubRepos(
  ctx: OperationContext,
  opts: { perPage?: number } = {},
): Promise<{ repos: Array<{ id: number; name: string; full_name: string; html_url: string; private: boolean }> }> {
  const tokens = await githubTokens(ctx);
  const data = await providerGet(`https://api.github.com/user/repos?per_page=${opts.perPage ?? 10}&sort=updated`, tokens.access_token, ctx.fetchFn ?? fetch);
  return { repos: Array.isArray(data) ? data : [] };
}

/** GitHub: read a file's contents (real GitHub API, base64 content decoded). */
export async function readGithubFile(
  ctx: OperationContext,
  opts: { owner: string; repo: string; path: string; ref?: string },
): Promise<{ path: string; sha?: string; content: string; encoding: string }> {
  const tokens = await githubTokens(ctx);
  const url = `https://api.github.com/repos/${encodeURIComponent(opts.owner)}/${encodeURIComponent(opts.repo)}/contents/${opts.path.split('/').map(encodeURIComponent).join('/')}${opts.ref ? `?ref=${encodeURIComponent(opts.ref)}` : ''}`;
  const data = await providerGet(url, tokens.access_token, ctx.fetchFn ?? fetch, { Accept: 'application/vnd.github+json' });
  if (data?.type !== 'file' || typeof data?.content !== 'string') {
    throw new ProviderError({ message: `GitHub path is not a file or has no content: ${opts.path}`, statusCode: 404, code: 'provider_error' });
  }
  return {
    path: data.path,
    sha: data.sha,
    content: Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8'),
    encoding: 'utf8',
  };
}

async function slackTokens(ctx: OperationContext): Promise<OAuthTokens> {
  return getValidAccessToken({ userId: ctx.userId, integrationId: 'slack', provider: 'slack', store: ctx.store, encryptionKey: ctx.encryptionKey, fetchFn: ctx.fetchFn ?? fetch });
}

/** Slack: list channels (real Slack API). */
export async function listSlackChannels(
  ctx: OperationContext,
  opts: { limit?: number } = {},
): Promise<{ channels: Array<{ id: string; name: string }> }> {
  const tokens = await slackTokens(ctx);
  const data = await providerGet(`https://slack.com/api/conversations.list?limit=${opts.limit ?? 10}&exclude_archived=true`, tokens.access_token, ctx.fetchFn ?? fetch);
  if (data?.ok === false) {
    throw new ProviderError({ message: `Slack list_channels failed: ${data?.error ?? 'unknown error'}`, statusCode: 502, code: 'provider_error' });
  }
  return { channels: data?.channels ?? [] };
}

/** Slack: post a message (real Slack API). */
export async function postSlackMessage(
  ctx: OperationContext,
  opts: { channel: string; text: string },
): Promise<{ ts: string; channel: string }> {
  const tokens = await slackTokens(ctx);
  const data = await providerPost('https://slack.com/api/chat.postMessage', tokens.access_token, { channel: opts.channel, text: opts.text }, ctx.fetchFn ?? fetch);
  if (data?.ok === false) {
    throw new ProviderError({ message: `Slack post_message failed: ${data?.error ?? 'unknown error'}`, statusCode: 502, code: 'provider_error' });
  }
  if (!data?.ts) throw new ProviderError({ message: 'Slack post_message returned no timestamp.', statusCode: 502, code: 'provider_error' });
  return { ts: data.ts, channel: data.channel };
}
