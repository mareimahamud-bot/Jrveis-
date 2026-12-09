import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { z } from 'zod';
import { badRequest } from '../errors';
import { env } from '../../config/env';

function notConfiguredReply(reply: any, capability: string, providerEnv: string, provider: string) {
  return reply.status(503).send({
    status: 'not_configured',
    capability,
    provider,
    message: `${capability} is not configured. Connect a real provider and set ${providerEnv} before marking this capability functional. No fake generation is performed.`,
  });
}

export async function creativeRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/creative/status', { preHandler: [requireAuth] }, async (_request, reply) => {
    return reply.send({
      image: { provider: env.IMAGE_PROVIDER, configured: env.IMAGE_PROVIDER !== 'none' },
      video: { provider: env.VIDEO_PROVIDER, configured: env.VIDEO_PROVIDER !== 'none' },
      audio: { provider: env.AUDIO_PROVIDER, configured: env.AUDIO_PROVIDER !== 'none' },
      threeD: { provider: env.THREED_PROVIDER, configured: env.THREED_PROVIDER !== 'none' },
      note: 'Creative generation endpoints return not_configured until a real provider is connected and tested.',
    });
  });

  app.post('/api/v1/creative/image/generate', { preHandler: [requireAuth] }, async (request, reply) => {
    const schema = z.object({ prompt: z.string().min(1), size: z.string().optional(), style: z.string().optional(), n: z.number().int().min(1).max(4).optional() });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid image generation request', parsed.error.flatten());
    if (env.IMAGE_PROVIDER === 'none') return notConfiguredReply(reply, 'Image generation', 'IMAGE_PROVIDER', env.IMAGE_PROVIDER);
    return reply.status(501).send({ status: 'provider_adapter_not_implemented_for_runtime', message: `Image provider '${env.IMAGE_PROVIDER}' selected but adapter not wired in this build.` });
  });

  app.post('/api/v1/creative/video/generate', { preHandler: [requireAuth] }, async (request, reply) => {
    const schema = z.object({ prompt: z.string().min(1), durationSeconds: z.number().int().positive().optional(), aspectRatio: z.string().optional() });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid video generation request', parsed.error.flatten());
    if (env.VIDEO_PROVIDER === 'none') return notConfiguredReply(reply, 'Video generation', 'VIDEO_PROVIDER', env.VIDEO_PROVIDER);
    return reply.status(501).send({ status: 'provider_adapter_not_implemented_for_runtime', message: `Video provider '${env.VIDEO_PROVIDER}' selected but adapter not wired in this build.` });
  });

  app.post('/api/v1/creative/audio/generate', { preHandler: [requireAuth] }, async (request, reply) => {
    const schema = z.object({ prompt: z.string().min(1), durationSeconds: z.number().int().positive().optional() });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid audio generation request', parsed.error.flatten());
    if (env.AUDIO_PROVIDER === 'none') return notConfiguredReply(reply, 'Audio generation', 'AUDIO_PROVIDER', env.AUDIO_PROVIDER);
    return reply.status(501).send({ status: 'provider_adapter_not_implemented_for_runtime', message: `Audio provider '${env.AUDIO_PROVIDER}' selected but adapter not wired in this build.` });
  });
}
