import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { z } from 'zod';
import { badRequest } from '../errors';
import { ProviderError } from '../../jarvis/voice/provider-error';
import {
  transcribeAudio,
  synthesizeSpeech,
  fetchAudioFromUrl,
  voiceConfigFromEnv,
  SUPPORTED_STT_PROVIDERS,
  SUPPORTED_TTS_PROVIDERS,
} from '../../jarvis/voice/dispatcher';
import { env } from '../../config/env';

function providerErrorReply(reply: any, err: ProviderError) {
  return reply.status(err.statusCode).send({
    status: err.code,
    message: err.message,
    ...(err.requiredConfig ? { requiredConfig: err.requiredConfig } : {}),
  });
}

export async function voiceRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/voice/status', { preHandler: [requireAuth] }, async (_request, reply) => {
    return reply.send({
      stt: {
        provider: env.STT_PROVIDER,
        configured: env.STT_PROVIDER !== 'none',
        supported: [...SUPPORTED_STT_PROVIDERS, 'faster-whisper (future, via python-media service)'],
        note: env.STT_PROVIDER === 'none' ? 'No STT provider configured. Set STT_PROVIDER and provider credentials before marking voice input functional.' : undefined,
      },
      tts: {
        provider: env.TTS_PROVIDER,
        configured: env.TTS_PROVIDER !== 'none',
        supported: [...SUPPORTED_TTS_PROVIDERS, 'local-tts (not implemented)'],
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

    try {
      let audio: Buffer;
      if (parsed.data.audioBase64) {
        try {
          audio = Buffer.from(parsed.data.audioBase64, 'base64');
        } catch {
          throw badRequest('audioBase64 is not valid base64');
        }
        if (audio.length === 0) throw badRequest('audioBase64 decoded to empty audio');
        if (audio.length > 25 * 1024 * 1024) throw badRequest('Audio exceeds the 25 MB Whisper upload limit');
      } else {
        audio = await fetchAudioFromUrl(parsed.data.audioUrl!);
      }
      const result = await transcribeAudio(voiceConfigFromEnv(), {
        audio,
        format: parsed.data.format,
        language: parsed.data.language,
      });
      return reply.send(result);
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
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

    try {
      const result = await synthesizeSpeech(voiceConfigFromEnv(), {
        text: parsed.data.text,
        voice: parsed.data.voice,
        speed: parsed.data.speed,
        format: parsed.data.format,
      });
      return reply.send(result);
    } catch (err) {
      if (err instanceof ProviderError) return providerErrorReply(reply, err);
      throw err;
    }
  });
}
