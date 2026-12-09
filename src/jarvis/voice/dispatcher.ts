import { env } from '../../config/env';
import {
  FetchFn,
  ProviderError,
  notConfigured,
  unsupportedProvider,
} from './provider-error';
import { transcribeWithOpenAI, TranscribeInput, TranscribeResult } from './openai-stt';
import { synthesizeWithOpenAI, synthesizeWithElevenLabs, SynthesizeInput, SynthesizeResult } from './tts';

export { ProviderError, notConfigured } from './provider-error';
export type { TranscribeInput, TranscribeResult, SynthesizeInput, SynthesizeResult };

export const SUPPORTED_STT_PROVIDERS = ['openai'] as const;
export const SUPPORTED_TTS_PROVIDERS = ['openai', 'elevenlabs'] as const;

/**
 * Fetch audio bytes from a URL (used for the audioUrl transcription input).
 * Only http(s) URLs, 25 MB cap (matches the Whisper upload limit).
 */
export async function fetchAudioFromUrl(
  audioUrl: string,
  fetchFn: FetchFn = fetch,
): Promise<Buffer> {
  let url: URL;
  try {
    url = new URL(audioUrl);
  } catch {
    throw new ProviderError({ message: `audioUrl is not a valid URL: ${audioUrl}`, statusCode: 400, code: 'invalid_audio_url' });
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ProviderError({ message: 'audioUrl must be an http(s) URL.', statusCode: 400, code: 'invalid_audio_url' });
  }
  const res = await fetchFn(url.toString());
  if (!res.ok) {
    throw new ProviderError({ message: `Failed to fetch audio from URL (HTTP ${res.status}).`, statusCode: 502, code: 'provider_error' });
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0) {
    throw new ProviderError({ message: 'Audio fetched from URL is empty.', statusCode: 400, code: 'invalid_audio' });
  }
  if (buf.length > 25 * 1024 * 1024) {
    throw new ProviderError({ message: 'Audio from URL exceeds the 25 MB Whisper upload limit.', statusCode: 400, code: 'invalid_audio' });
  }
  return buf;
}

export interface VoiceConfig {
  sttProvider: string;
  ttsProvider: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  elevenlabsApiKey: string;
}

/** Build the dispatcher config from the process env (routes call this). */
export function voiceConfigFromEnv(): VoiceConfig {
  return {
    sttProvider: env.STT_PROVIDER,
    ttsProvider: env.TTS_PROVIDER,
    openaiApiKey: env.OPENAI_API_KEY ?? '',
    openaiBaseUrl: env.OPENAI_BASE_URL,
    elevenlabsApiKey: env.ELEVENLABS_API_KEY ?? '',
  };
}

/** STT dispatcher keyed by env provider name. */
export async function transcribeAudio(
  config: VoiceConfig,
  input: TranscribeInput,
  fetchFn: FetchFn = fetch,
): Promise<TranscribeResult> {
  const provider = (config.sttProvider ?? 'none').toLowerCase();
  if (provider === 'none' || provider === '') {
    throw notConfigured('Speech-to-text', ['STT_PROVIDER', 'OPENAI_API_KEY']);
  }
  if (provider === 'openai') {
    return transcribeWithOpenAI({ apiKey: config.openaiApiKey, baseUrl: config.openaiBaseUrl, input, fetchFn });
  }
  throw unsupportedProvider('speech-to-text', provider, [...SUPPORTED_STT_PROVIDERS]);
}

/** TTS dispatcher keyed by env provider name. */
export async function synthesizeSpeech(
  config: VoiceConfig,
  input: SynthesizeInput,
  fetchFn: FetchFn = fetch,
): Promise<SynthesizeResult> {
  const provider = (config.ttsProvider ?? 'none').toLowerCase();
  if (provider === 'none' || provider === '') {
    throw notConfigured('Text-to-speech', ['TTS_PROVIDER', 'OPENAI_API_KEY or ELEVENLABS_API_KEY']);
  }
  if (provider === 'openai') {
    return synthesizeWithOpenAI({ apiKey: config.openaiApiKey, baseUrl: config.openaiBaseUrl, input, fetchFn });
  }
  if (provider === 'elevenlabs') {
    return synthesizeWithElevenLabs({ apiKey: config.elevenlabsApiKey, input, fetchFn });
  }
  throw unsupportedProvider('text-to-speech', provider, [...SUPPORTED_TTS_PROVIDERS]);
}
