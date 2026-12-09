import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { z } from 'zod';
import { badRequest } from '../errors';
import { env } from '../../config/env';

export async function voiceRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/voice/status', { preHandler: [requireAuth] }, async (_request, reply) => {
    return reply.send({
      stt: {
        provider: env.STT_PROVIDER,
        configured: env.STT_PROVIDER !== 'none',
        supported: ['whisper-compatible', 'faster-whisper', 'openai-audio'],
        note: env.STT_PROVIDER === 'none' ? 'No STT provider configured. Set STT_PROVIDER and provider credentials before marking voice input functional.' : undefined,
      },
      tts: {
        provider: env.TTS_PROVIDER,
        configured: env.TTS_PROVIDER !== 'none',
        supported: ['openai-tts', 'elevenlabs', 'local-tts'],
        note: env.TTS_PROVIDER === 'none' ? 'No TTS provider configured. Set TTS_PROVIDER and provider credentials before marking voice output functional.' : undefined,
      },
      streaming: {
        websocket: '/ws',
        events: ['voice.transcription.partial', 'voice.transcription.completed', 'voice.response.ready'],
      },
    });
  });

  app.post('/api/v1/voice/transcribe', { preHandler: [requireAuth] }, async (request, reply) => {
    const schema = z.object({
      audioBase64: z.string().optional(),
      audioUrl: z.string().url().optional(),
      language: z.string().optional(),
      format: z.string().optional(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid transcription request', parsed.error.flatten());
    if (!parsed.data.audioBase64 && !parsed.data.audioUrl) throw badRequest('Provide audioBase64 or audioUrl');

    if (env.STT_PROVIDER === 'none') {
      return reply.status(503).send({
        status: 'not_configured',
        message: 'Speech-to-text is not configured. Connect an STT provider (e.g., Whisper-compatible/OpenAI audio/Faster-Whisper service) and set STT_PROVIDER before using transcription.',
        requiredConfig: ['STT_PROVIDER', 'provider credentials'],
      });
    }

    // Adapter dispatch point: real provider call goes here when configured.
    return reply.status(501).send({
      status: 'provider_adapter_not_implemented_for_runtime',
      message: `STT provider '${env.STT_PROVIDER}' is selected but no runtime adapter is wired in this build. Implement the adapter in src/jarvis/voice and connect credentials.`,
    });
  });

  app.post('/api/v1/voice/synthesize', { preHandler: [requireAuth] }, async (request, reply) => {
    const schema = z.object({
      text: z.string().min(1).max(5000),
      voice: z.string().optional(),
      language: z.string().optional(),
      speed: z.number().min(0.25).max(4).optional(),
      format: z.enum(['mp3', 'wav', 'ogg']).optional(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid synthesis request', parsed.error.flatten());

    if (env.TTS_PROVIDER === 'none') {
      return reply.status(503).send({
        status: 'not_configured',
        message: 'Text-to-speech is not configured. Connect a TTS provider and set TTS_PROVIDER before using synthesis.',
        requiredConfig: ['TTS_PROVIDER', 'provider credentials'],
      });
    }

    return reply.status(501).send({
      status: 'provider_adapter_not_implemented_for_runtime',
      message: `TTS provider '${env.TTS_PROVIDER}' is selected but no runtime adapter is wired in this build. Implement the adapter in src/jarvis/voice and connect credentials.`,
    });
  });
}
