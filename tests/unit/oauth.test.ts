import { describe, it, expect, vi } from 'vitest';
import {
  signState,
  verifyState,
  deriveEncryptionKey,
  encryptTokens,
  decryptTokens,
  exchangeCodeForTokens,
  refreshGoogleToken,
  getValidAccessToken,
  listGmailMessages,
  oauthNotConnected,
  TokenStore,
  StoredConnection,
  OAuthTokens,
} from '../../src/integrations/oauth';

const SECRET = 'test-state-secret';
const HEX_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function memoryStore(conn: StoredConnection | null, onSave?: (tokens: OAuthTokens) => void): TokenStore & { saved: OAuthTokens[] } {
  const saved: OAuthTokens[] = [];
  return {
    saved,
    async get() {
      return conn;
    },
    async save(_userId, _integrationId, _provider, tokens) {
      saved.push(tokens);
      onSave?.(tokens);
    },
  };
}

function connectedStore(tokens: OAuthTokens, key: string): TokenStore {
  const conn: StoredConnection = {
    integrationId: 'gmail',
    provider: 'google',
    status: 'CONNECTED',
    metadata: { oauth: { encrypted: encryptTokens(key, tokens), provider: 'google', connectedAt: new Date().toISOString(), scopes: [] } },
  };
  return memoryStore(conn);
}

describe('signed state token', () => {
  it('sign/verify round-trips the payload', () => {
    const token = signState(SECRET, { userId: 'u1', integrationId: 'gmail' });
    const payload = verifyState(SECRET, token);
    expect(payload.userId).toBe('u1');
    expect(payload.integrationId).toBe('gmail');
    expect(payload.nonce).toBeTruthy();
    expect(payload.exp).toBeGreaterThan(Date.now());
  });

  it('rejects a tampered signature', () => {
    const token = signState(SECRET, { userId: 'u1', integrationId: 'gmail' });
    const [body] = token.split('.');
    expect(() => verifyState(SECRET, `${body}.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA`)).toThrow(/signature mismatch/);
  });

  it('rejects a token signed with a different secret', () => {
    const token = signState('other-secret', { userId: 'u1', integrationId: 'gmail' });
    expect(() => verifyState(SECRET, token)).toThrow();
  });

  it('rejects an expired token', () => {
    const token = signState(SECRET, { userId: 'u1', integrationId: 'gmail', expiresInSeconds: -1 });
    expect(() => verifyState(SECRET, token)).toThrow(/expired/);
  });

  it('rejects a malformed token', () => {
    expect(() => verifyState(SECRET, 'not-a-state-token')).toThrow();
  });
});

describe('AES-256-GCM token encryption', () => {
  const tokens: OAuthTokens = { access_token: 'ya29.test', refresh_token: '1//refresh', expires_in: 3600, expiresAt: Date.now() + 3600000 };

  it('encrypt/decrypt round-trips with a 64-hex key', () => {
    const blob = encryptTokens(HEX_KEY, tokens);
    expect(blob).not.toContain('ya29.test');
    expect(decryptTokens(HEX_KEY, blob)).toEqual(tokens);
  });

  it('encrypt/decrypt round-trips with a passphrase key', () => {
    const blob = encryptTokens('some-passphrase-key', tokens);
    expect(decryptTokens('some-passphrase-key', blob)).toEqual(tokens);
  });

  it('decryption with the wrong key fails', () => {
    const blob = encryptTokens(HEX_KEY, tokens);
    expect(() => decryptTokens('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', blob)).toThrow();
  });

  it('deriveEncryptionKey refuses an empty key', () => {
    expect(() => deriveEncryptionKey('')).toThrow(/OAUTH_TOKEN_ENCRYPTION_KEY/);
  });
});

describe('code exchange (fetch stubbed)', () => {
  it('exchanges a code for tokens and computes expiresAt', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ access_token: 'tok', refresh_token: 'ref', expires_in: 3600, token_type: 'Bearer' }));
    const tokens = await exchangeCodeForTokens('github', 'auth-code-123', fetchFn as any);
    expect(tokens.access_token).toBe('tok');
    expect(tokens.refresh_token).toBe('ref');
    expect(tokens.expiresAt).toBeGreaterThan(Date.now());
    const [url, init] = fetchFn.mock.calls[0] as [string, any];
    expect(url).toContain('github.com/login/oauth/access_token');
    expect(init.body).toContain('code=auth-code-123');
    expect(init.body).toContain('grant_type=authorization_code');
  });

  it('provider error response -> provider_error', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ error: 'invalid_grant', error_description: 'bad code' }, 400));
    await expect(exchangeCodeForTokens('google', 'bad-code', fetchFn as any)).rejects.toMatchObject({ code: 'provider_error' });
  });

  it('refreshGoogleToken posts the refresh_token grant', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ access_token: 'new-tok', expires_in: 3600 }));
    const tokens = await refreshGoogleToken('1//refresh', fetchFn as any);
    expect(tokens.access_token).toBe('new-tok');
    expect(tokens.refresh_token).toBe('1//refresh'); // preserved when provider omits it
    const [url, init] = fetchFn.mock.calls[0] as [string, any];
    expect(url).toContain('oauth2.googleapis.com/token');
    expect(init.body).toContain('grant_type=refresh_token');
  });
});

describe('getValidAccessToken with a stub store', () => {
  it('throws oauth_not_connected when there is no connection', async () => {
    const store = memoryStore(null);
    await expect(
      getValidAccessToken({ userId: 'u1', integrationId: 'gmail', provider: 'google', store, encryptionKey: HEX_KEY }),
    ).rejects.toMatchObject({ code: 'oauth_not_connected', statusCode: 503 });
    expect(oauthNotConnected('gmail').code).toBe('oauth_not_connected');
  });

  it('returns a still-valid token without refreshing', async () => {
    const store = connectedStore({ access_token: 'live', expiresAt: Date.now() + 3600000 }, HEX_KEY) as TokenStore & { saved: OAuthTokens[] };
    const fetchFn = vi.fn();
    const tokens = await getValidAccessToken({ userId: 'u1', integrationId: 'gmail', provider: 'google', store, encryptionKey: HEX_KEY, fetchFn: fetchFn as any });
    expect(tokens.access_token).toBe('live');
    expect(fetchFn).not.toHaveBeenCalled();
    expect(store.saved).toHaveLength(0);
  });

  it('refreshes an expired google token and persists the new one', async () => {
    const store = connectedStore({ access_token: 'stale', refresh_token: '1//refresh', expiresAt: Date.now() - 1000 }, HEX_KEY) as TokenStore & { saved: OAuthTokens[] };
    const fetchFn = vi.fn(async () => jsonResponse({ access_token: 'fresh', expires_in: 3600 }));
    const tokens = await getValidAccessToken({ userId: 'u1', integrationId: 'gmail', provider: 'google', store, encryptionKey: HEX_KEY, fetchFn: fetchFn as any });
    expect(tokens.access_token).toBe('fresh');
    expect(store.saved).toHaveLength(1);
    expect(store.saved[0].access_token).toBe('fresh');
  });
});

describe('gmail operation (fetch + store stubbed)', () => {
  it('listGmailMessages calls the Gmail API with the stored token', async () => {
    const store = connectedStore({ access_token: 'live', expiresAt: Date.now() + 3600000 }, HEX_KEY);
    const fetchFn = vi.fn(async () => jsonResponse({ messages: [{ id: 'm1', threadId: 't1' }], resultSizeEstimate: 1 }));
    const result = await listGmailMessages(
      { userId: 'u1', store, encryptionKey: HEX_KEY, fetchFn: fetchFn as any },
      { maxResults: 5 },
    );
    expect(result.messages).toEqual([{ id: 'm1', threadId: 't1' }]);
    const [url, init] = fetchFn.mock.calls[0] as [string, any];
    expect(url).toContain('gmail.googleapis.com/gmail/v1/users/me/messages');
    expect(init.headers.Authorization).toBe('Bearer live');
  });

  it('listGmailMessages without a connection fails oauth_not_connected', async () => {
    const store = memoryStore(null);
    await expect(
      listGmailMessages({ userId: 'u1', store, encryptionKey: HEX_KEY, fetchFn: vi.fn() as any }),
    ).rejects.toMatchObject({ code: 'oauth_not_connected' });
  });
});
