import { FastifyInstance, FastifyRequest } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { z } from 'zod';
import { badRequest, notFound } from '../errors';
import { env } from '../../config/env';
import { prisma } from '../../database/prisma';
import { writeAuditLog } from '../../security/audit';
import { integrationRegistry } from '../../integrations/integration-registry';
import { ProviderError } from '../../jarvis/voice/provider-error';
import {
  OAuthProvider,
  TokenStore,
  OperationContext,
  isOAuthProvider,
  defaultIntegrationId,
  getOAuthClientConfig,
  buildAuthorizeUrl,
  verifyState,
  exchangeCodeForTokens,
  encryptTokens,
  listGmailMessages,
  sendGmailMessage,
  listDriveFiles,
  listCalendarEvents,
  listGithubRepos,
  readGithubFile,
  listSlackChannels,
  postSlackMessage,
} from '../../integrations/oauth';

/**
 * Prisma-backed TokenStore. Tokens are stored AES-256-GCM encrypted inside
 * IntegrationConnection.metadata (metadata.oauth.encrypted); the raw token
 * never lands in credentialsRef or in any log.
 */
export const prismaTokenStore: TokenStore = {
  async get(userId, integrationId) {
    const conn = await prisma.integrationConnection.findUnique({
      where: { userId_integrationId: { userId, integrationId } },
    });
    if (!conn) return null;
    return {
      integrationId: conn.integrationId,
      provider: conn.provider,
      status: conn.status,
      metadata: (conn.metadata as Record<string, unknown> | null) ?? null,
    };
  },
  async save(userId, integrationId, provider, tokens, scopes) {
    const encrypted = encryptTokens(env.OAUTH_TOKEN_ENCRYPTION_KEY, tokens);
    const metadata = {
      oauth: {
        encrypted,
        provider,
        connectedAt: new Date().toISOString(),
        scopes,
      },
    };
    await prisma.integrationConnection.upsert({
      where: { userId_integrationId: { userId, integrationId } },
      update: {
        provider,
        status: 'CONNECTED',
        scopes,
        metadata: metadata as any,
        lastHealthAt: new Date(),
        lastError: null,
      },
      create: {
        userId,
        integrationId,
        provider,
        status: 'CONNECTED',
        scopes,
        credentialsRef: 'oauth:encrypted-in-metadata',
        metadata: metadata as any,
        lastHealthAt: new Date(),
      },
    });
  },
};

function providerErrorReply(reply: any, err: ProviderError) {
  return reply.status(err.statusCode).send({
    status: err.code,
    message: err.message,
    ...(err.requiredConfig ? { requiredConfig: err.requiredConfig } : {}),
  });
}

function opCtx(request: FastifyRequest): OperationContext {
  return {
    userId: request.authUser!.id,
    store: prismaTokenStore,
    encryptionKey: env.OAUTH_TOKEN_ENCRYPTION_KEY,
    fetchFn: fetch,
  };
}

function resolveProvider(request: FastifyRequest): OAuthProvider {
  const { provider } = request.params as { provider: string };
  if (!isOAuthProvider(provider)) throw notFound(`OAuth provider not supported: ${provider}`);
  return provider;
}

/** Validate an ?integration= id against the catalog for this provider. */
function resolveIntegrationId(provider: OAuthProvider, requested?: string): string {
  const integrationId = requested ?? defaultIntegrationId(provider);
  const def = integrationRegistry.get(integrationId);
  if (!def) throw notFound(`Integration not found: ${integrationId}`);
  if (!integrationRegistry.isOAuthIntegration(integrationId)) {
    throw badRequest(`Integration '${integrationId}' does not use OAuth2.`);
  }
  if (def.provider !== provider) {
    throw badRequest(`Integration '${integrationId}' belongs to provider '${def.provider}', not '${provider}'.`);
  }
  return integrationId;
}

export async function oauthRoutes(app: FastifyInstance): Promise<void> {
  // -- OAuth status for one provider -------------------------------------
  app.get('/api/v1/oauth/:provider/status', { preHandler: [requireAuth] }, async (request, reply) => {
    const provider = resolveProvider(request);
    const cfg = getOAuthClientConfig(provider);
    const integrationId = resolveIntegrationId(provider, (request.query as any)?.integration);
    const conn = await prismaTokenStore.get(request.authUser!.id, integrationId);
    return reply.send({
      provider,
      integrationId,
      clientConfigured: Boolean(cfg.clientId?.trim() && cfg.clientSecret?.trim()),
      encryptionConfigured: Boolean(env.OAUTH_TOKEN_ENCRYPTION_KEY),
      connected: conn?.status === 'CONNECTED',
      authorizeUrl: `/api/v1/oauth/${provider}/authorize${integrationId !== defaultIntegrationId(provider) ? `?integration=${integrationId}` : ''}`,
      oauthIntegrations: integrationRegistry.listOAuthIntegrations().map((i) => i.id),
    });
  });

  // -- Step 1: redirect the user to the provider's authorize page --------
  app.get('/api/v1/oauth/:provider/authorize', { preHandler: [requireAuth] }, async (request, reply) => {
    const provider = resolveProvider(request);
    const integrationId = resolveIntegrationId(provider, (request.query as any)?.integration);
    try {
      const url = buildAuthorizeUrl(provider, {
        userId: request.authUser!.id,
        integrationId,
        encryptionKey: env.OAUTH_TOKEN_ENCRYPTION_KEY,
      });
      return reply.redirect(url);
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  // -- Step 2: provider redirects back with ?code=&state= ----------------
  // No requireAuth here: this is the provider's redirect, authenticated by
  // the signed state token (which carries the user id).
  app.get('/api/v1/oauth/:provider/callback', async (request, reply) => {
    const provider = resolveProvider(request);
    const query = request.query as { code?: string; state?: string; error?: string };
    try {
      if (query.error) {
        throw new ProviderError({ message: `${provider} authorization failed: ${query.error}`, statusCode: 400, code: 'provider_error' });
      }
      if (!query.code || !query.state) throw badRequest('Missing code or state in OAuth callback');
      const state = verifyState(env.OAUTH_TOKEN_ENCRYPTION_KEY, query.state);
      const tokens = await exchangeCodeForTokens(provider, query.code);
      const cfg = getOAuthClientConfig(provider);
      await prismaTokenStore.save(state.userId, state.integrationId, provider, tokens, cfg.scopes);
      await writeAuditLog({
        actorUserId: state.userId,
        actorType: 'user',
        action: 'integration.oauth_connected',
        resourceType: 'integration_connection',
        metadata: { integrationId: state.integrationId, provider },
      });
      return reply.send({
        status: 'connected',
        provider,
        integrationId: state.integrationId,
        userId: state.userId,
        note: 'Tokens are stored AES-256-GCM encrypted in the connection metadata. Use the /api/v1/integrations/:id/... operation endpoints to call the provider.',
      });
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  // -- Real operations, scoped to the caller's own connection -------------
  app.get('/api/v1/integrations/gmail/messages', { preHandler: [requireAuth] }, async (request, reply) => {
    const q = request.query as { maxResults?: string; q?: string };
    try {
      return reply.send(await listGmailMessages(opCtx(request), {
        maxResults: q.maxResults ? Number(q.maxResults) : 10,
        query: q.q,
      }));
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  app.post('/api/v1/integrations/gmail/messages', { preHandler: [requireAuth] }, async (request, reply) => {
    const schema = z.object({ to: z.string().email(), subject: z.string().min(1), body: z.string().min(1) });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid send_message request', parsed.error.flatten());
    try {
      return reply.send(await sendGmailMessage(opCtx(request), parsed.data));
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  app.get('/api/v1/integrations/google-drive/files', { preHandler: [requireAuth] }, async (request, reply) => {
    const q = request.query as { pageSize?: string; q?: string };
    try {
      return reply.send(await listDriveFiles(opCtx(request), {
        pageSize: q.pageSize ? Number(q.pageSize) : 10,
        query: q.q,
      }));
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  app.get('/api/v1/integrations/google-calendar/events', { preHandler: [requireAuth] }, async (request, reply) => {
    const q = request.query as { timeMin?: string; timeMax?: string; maxResults?: string };
    try {
      return reply.send(await listCalendarEvents(opCtx(request), {
        timeMin: q.timeMin,
        timeMax: q.timeMax,
        maxResults: q.maxResults ? Number(q.maxResults) : 10,
      }));
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  app.get('/api/v1/integrations/github/repos', { preHandler: [requireAuth] }, async (request, reply) => {
    const q = request.query as { perPage?: string };
    try {
      return reply.send(await listGithubRepos(opCtx(request), {
        perPage: q.perPage ? Number(q.perPage) : 10,
      }));
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  app.get('/api/v1/integrations/github/repos/:owner/:repo/file', { preHandler: [requireAuth] }, async (request, reply) => {
    const { owner, repo } = request.params as { owner: string; repo: string };
    const q = request.query as { path?: string; ref?: string };
    if (!q.path) throw badRequest('Query parameter path is required');
    try {
      return reply.send(await readGithubFile(opCtx(request), { owner, repo, path: q.path, ref: q.ref }));
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  app.get('/api/v1/integrations/slack/channels', { preHandler: [requireAuth] }, async (request, reply) => {
    const q = request.query as { limit?: string };
    try {
      return reply.send(await listSlackChannels(opCtx(request), {
        limit: q.limit ? Number(q.limit) : 10,
      }));
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  app.post('/api/v1/integrations/slack/messages', { preHandler: [requireAuth] }, async (request, reply) => {
    const schema = z.object({ channel: z.string().min(1), text: z.string().min(1) });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid post_message request', parsed.error.flatten());
    try {
      return reply.send(await postSlackMessage(opCtx(request), parsed.data));
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });
}
