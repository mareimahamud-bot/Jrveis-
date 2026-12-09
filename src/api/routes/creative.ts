import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { z } from 'zod';
import { badRequest } from '../errors';
import { env } from '../../config/env';
import { ProviderError } from '../../jarvis/voice/provider-error';
import {
  generateImage,
  generateVideo,
  generateAudioNotConfigured,
  getVideoTaskStatus,
  mediaConfigFromEnv,
  SUPPORTED_IMAGE_PROVIDERS,
  SUPPORTED_VIDEO_PROVIDERS,
} from '../../jarvis/media/dispatcher';

function providerErrorReply(reply: any, err: ProviderError) {
  return reply.status(err.statusCode).send({
    status: err.code,
    message: err.message,
    ...(err.requiredConfig ? { requiredConfig: err.requiredConfig } : {}),
  });
}

export async function creativeRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/creative/status', { preHandler: [requireAuth] }, async (_request, reply) => {
    return reply.send({
      image: { provider: env.IMAGE_PROVIDER, configured: env.IMAGE_PROVIDER !== 'none', supported: [...SUPPORTED_IMAGE_PROVIDERS] },
      video: { provider: env.VIDEO_PROVIDER, configured: env.VIDEO_PROVIDER !== 'none', supported: [...SUPPORTED_VIDEO_PROVIDERS] },
      audio: { provider: env.AUDIO_PROVIDER, configured: false, note: 'No audio provider is wired in this build.' },
      threeD: { provider: env.THREED_PROVIDER, configured: env.THREED_PROVIDER !== 'none', note: 'No 3D provider is wired in this build.' },
      note: 'Creative generation endpoints call the real configured provider. Unconfigured capabilities return not_configured; no fake generation is performed.',
    });
  });

  app.post('/api/v1/creative/image/generate', { preHandler: [requireAuth] }, async (request, reply) => {
    const schema = z.object({ prompt: z.string().min(1), size: z.string().optional(), style: z.string().optional(), n: z.number().int().min(1).max(4).optional() });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid image generation request', parsed.error.flatten());
    try {
      const result = await generateImage(mediaConfigFromEnv(), {
        prompt: parsed.data.prompt,
        size: parsed.data.size,
        style: parsed.data.style,
        n: parsed.data.n,
      });
      return reply.send(result);
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  app.post('/api/v1/creative/video/generate', { preHandler: [requireAuth] }, async (request, reply) => {
    const schema = z.object({ prompt: z.string().min(1), durationSeconds: z.number().int().positive().optional(), aspectRatio: z.string().optional() });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid video generation request', parsed.error.flatten());
    try {
      // Async: starts a real Runway task; returns the provider task id + status, never a finished video.
      const result = await generateVideo(mediaConfigFromEnv(), {
        prompt: parsed.data.prompt,
        durationSeconds: parsed.data.durationSeconds,
        aspectRatio: parsed.data.aspectRatio,
      });
      return reply.send({ ...result, note: 'Video generation is asynchronous. Poll GET /api/v1/creative/video/tasks/:taskId for completion; no finished video is claimed here.' });
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  app.get('/api/v1/creative/video/tasks/:taskId', { preHandler: [requireAuth] }, async (request, reply) => {
    const { taskId } = request.params as { taskId: string };
    if (!taskId) throw badRequest('taskId is required');
    try {
      const result = await getVideoTaskStatus(mediaConfigFromEnv(), taskId);
      return reply.send(result);
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });

  app.post('/api/v1/creative/audio/generate', { preHandler: [requireAuth] }, async (request, reply) => {
    const schema = z.object({ prompt: z.string().min(1), durationSeconds: z.number().int().positive().optional() });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid audio generation request', parsed.error.flatten());
    try {
      generateAudioNotConfigured();
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });
}
