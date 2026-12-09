import { FetchFn, ProviderError, missingKey, providerHttpError } from './provider-error';

export interface TranscribeInput {
  /** Raw audio bytes (decoded from audioBase64 by the route, or fetched from audioUrl). */
  audio: Buffer;
  /** Audio container, e.g. 'mp3' | 'wav' | 'm4a' | 'ogg' | 'webm' | 'flac'. Defaults to 'mp3'. */
  format?: string;
  language?: string;
}

export interface TranscribeResult {
  provider: 'openai';
  text: string;
  language?: string;
  durationSeconds?: number;
}

const EXT_BY_FORMAT: Record<string, string> = {
  mp3: 'mp3',
  wav: 'wav',
  m4a: 'm4a',
  ogg: 'ogg',
  webm: 'webm',
  flac: 'flac',
  mp4: 'mp4',
  mpeg: 'mp3',
};

/**
 * OpenAI audio transcriptions (Whisper, model whisper-1).
 * Real call only — throws ProviderError when the key is missing or the API fails.
 */
export async function transcribeWithOpenAI(
  opts: {
    apiKey: string;
    baseUrl: string;
    input: TranscribeInput;
    fetchFn?: FetchFn;
  },
): Promise<TranscribeResult> {
  const fetchFn = opts.fetchFn ?? fetch;
  if (!opts.apiKey?.trim()) throw missingKey('openai', ['OPENAI_API_KEY']);
  if (!opts.input.audio?.length) {
    throw new ProviderError({ message: 'No audio bytes provided for transcription.', statusCode: 400, code: 'invalid_audio' });
  }
  const ext = EXT_BY_FORMAT[(opts.input.format ?? 'mp3').toLowerCase()] ?? 'mp3';
  const mime =
    ext === 'wav' ? 'audio/wav'
    : ext === 'ogg' ? 'audio/ogg'
    : ext === 'webm' ? 'audio/webm'
    : ext === 'flac' ? 'audio/flac'
    : 'audio/mpeg';

  const form = new FormData();
  form.append('file', new Blob([opts.input.audio as unknown as BlobPart], { type: mime }), `audio.${ext}`);
  form.append('model', 'whisper-1');
  if (opts.input.language) form.append('language', opts.input.language);
  form.append('response_format', 'json');

  const res = await fetchFn(`${opts.baseUrl.replace(/\/$/, '')}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${opts.apiKey}` },
    body: form,
  });
  if (!res.ok) throw await providerHttpError('openai', 'transcription', res);
  const data: any = await res.json();
  return {
    provider: 'openai',
    text: typeof data?.text === 'string' ? data.text : '',
    language: data?.language,
    durationSeconds: typeof data?.duration === 'number' ? data.duration : undefined,
  };
}
