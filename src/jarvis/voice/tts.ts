import { FetchFn, ProviderError, missingKey, providerHttpError } from './provider-error';

export interface SynthesizeInput {
  text: string;
  voice?: string;
  /** Playback speed 0.25–4 (OpenAI only; ElevenLabs ignores it). */
  speed?: number;
  /** Requested container. OpenAI honours mp3/opus/aac/flac/wav/pcm; ElevenLabs always returns mp3. */
  format?: 'mp3' | 'wav' | 'ogg';
}

export interface SynthesizeResult {
  provider: 'openai' | 'elevenlabs';
  /** Real audio bytes from the provider, base64-encoded. */
  audioBase64: string;
  format: string;
  byteSize: number;
  voice: string;
}

async function responseToBase64(res: Response): Promise<{ audioBase64: string; byteSize: number }> {
  const buf = Buffer.from(await res.arrayBuffer());
  return { audioBase64: buf.toString('base64'), byteSize: buf.length };
}

/**
 * OpenAI TTS (POST /audio/speech, model tts-1). Returns the provider's real
 * MP3 bytes as base64 — never synthesised locally, never a placeholder.
 */
export async function synthesizeWithOpenAI(
  opts: {
    apiKey: string;
    baseUrl: string;
    input: SynthesizeInput;
    fetchFn?: FetchFn;
  },
): Promise<SynthesizeResult> {
  const fetchFn = opts.fetchFn ?? fetch;
  if (!opts.apiKey?.trim()) throw missingKey('openai', ['OPENAI_API_KEY']);
  const voice = opts.input.voice ?? 'alloy';
  const format = opts.input.format ?? 'mp3';
  const res = await fetchFn(`${opts.baseUrl.replace(/\/$/, '')}/audio/speech`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${opts.apiKey}` },
    body: JSON.stringify({
      model: 'tts-1',
      input: opts.input.text,
      voice,
      response_format: format,
      speed: opts.input.speed,
    }),
  });
  if (!res.ok) throw await providerHttpError('openai', 'text-to-speech', res);
  const { audioBase64, byteSize } = await responseToBase64(res);
  if (byteSize === 0) {
    throw new ProviderError({ message: 'OpenAI TTS returned an empty audio response.', statusCode: 502, code: 'provider_error' });
  }
  return { provider: 'openai', audioBase64, format, byteSize, voice };
}

/** Default ElevenLabs voice (Rachel) used when the caller passes no voice id. */
export const ELEVENLABS_DEFAULT_VOICE_ID = '21m00Tcm4TlvDq8ikWAM';

/**
 * ElevenLabs TTS (POST /v1/text-to-speech/{voice_id}).
 * `voice` may be an ElevenLabs voice_id, or a friendly name — names are passed
 * through as-is, so callers should prefer a voice_id. Returns real MP3 bytes.
 */
export async function synthesizeWithElevenLabs(
  opts: {
    apiKey: string;
    input: SynthesizeInput;
    fetchFn?: FetchFn;
  },
): Promise<SynthesizeResult> {
  const fetchFn = opts.fetchFn ?? fetch;
  if (!opts.apiKey?.trim()) throw missingKey('elevenlabs', ['ELEVENLABS_API_KEY']);
  const voiceId = opts.input.voice ?? ELEVENLABS_DEFAULT_VOICE_ID;
  const res = await fetchFn(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'audio/mpeg',
      'xi-api-key': opts.apiKey,
    },
    body: JSON.stringify({
      text: opts.input.text,
      model_id: 'eleven_multilingual_v2',
      output_format: 'mp3_44100_128',
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    }),
  });
  if (!res.ok) throw await providerHttpError('elevenlabs', 'text-to-speech', res);
  const { audioBase64, byteSize } = await responseToBase64(res);
  if (byteSize === 0) {
    throw new ProviderError({ message: 'ElevenLabs TTS returned an empty audio response.', statusCode: 502, code: 'provider_error' });
  }
  return { provider: 'elevenlabs', audioBase64, format: 'mp3', byteSize, voice: voiceId };
}
