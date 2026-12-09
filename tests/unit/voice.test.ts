import { describe, it, expect, vi } from 'vitest';
import {
  transcribeAudio,
  synthesizeSpeech,
  fetchAudioFromUrl,
  VoiceConfig,
} from '../../src/jarvis/voice/dispatcher';
import { ProviderError } from '../../src/jarvis/voice/provider-error';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function bytesResponse(bytes: number[]): Response {
  return new Response(new Uint8Array(bytes), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
}

const baseConfig: VoiceConfig = {
  sttProvider: 'openai',
  ttsProvider: 'openai',
  openaiApiKey: 'sk-test-openai',
  openaiBaseUrl: 'https://api.openai.com/v1',
  elevenlabsApiKey: 'el-test-key',
};

describe('voice provider gating', () => {
  it('transcribe with provider none -> 503 not_configured', async () => {
    const fetchFn = vi.fn();
    await expect(
      transcribeAudio({ ...baseConfig, sttProvider: 'none' }, { audio: Buffer.from('x') }, fetchFn as any),
    ).rejects.toMatchObject({ code: 'not_configured', statusCode: 503 });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('transcribe with openai but no key -> 503 not_configured', async () => {
    await expect(
      transcribeAudio({ ...baseConfig, openaiApiKey: '' }, { audio: Buffer.from('x') }, (async () => jsonResponse({})) as any),
    ).rejects.toMatchObject({ code: 'not_configured', statusCode: 503 });
  });

  it('transcribe with unknown provider -> 400 unsupported_provider', async () => {
    await expect(
      transcribeAudio({ ...baseConfig, sttProvider: 'whisper-local' }, { audio: Buffer.from('x') }, (async () => jsonResponse({})) as any),
    ).rejects.toMatchObject({ code: 'unsupported_provider', statusCode: 400 });
  });

  it('synthesize with provider none -> 503 not_configured', async () => {
    await expect(
      synthesizeSpeech({ ...baseConfig, ttsProvider: 'none' }, { text: 'hi' }, vi.fn() as any),
    ).rejects.toMatchObject({ code: 'not_configured', statusCode: 503 });
  });

  it('synthesize with unknown provider -> 400 unsupported_provider', async () => {
    await expect(
      synthesizeSpeech({ ...baseConfig, ttsProvider: 'local-tts' }, { text: 'hi' }, vi.fn() as any),
    ).rejects.toMatchObject({ code: 'unsupported_provider', statusCode: 400 });
  });
});

describe('openai stt (fetch stubbed)', () => {
  it('posts multipart to /audio/transcriptions and returns the transcript', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ text: 'hello world', language: 'en', duration: 1.2 }));
    const result = await transcribeAudio(baseConfig, { audio: Buffer.from([1, 2, 3]), format: 'mp3', language: 'en' }, fetchFn as any);
    expect(result).toEqual({ provider: 'openai', text: 'hello world', language: 'en', durationSeconds: 1.2 });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] as [string, any];
    expect(url).toBe('https://api.openai.com/v1/audio/transcriptions');
    expect(init.headers.Authorization).toBe('Bearer sk-test-openai');
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.body.get('model')).toBe('whisper-1');
  });

  it('provider HTTP error -> 502 provider_error', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ error: { message: 'bad key' } }, 401));
    await expect(
      transcribeAudio(baseConfig, { audio: Buffer.from('x') }, fetchFn as any),
    ).rejects.toMatchObject({ code: 'provider_error', statusCode: 502 });
  });
});

describe('tts (fetch stubbed)', () => {
  it('openai returns real bytes as base64 with byte size', async () => {
    const fetchFn = vi.fn(async () => bytesResponse([10, 20, 30]));
    const result = await synthesizeSpeech(baseConfig, { text: 'hello', voice: 'alloy', format: 'mp3' }, fetchFn as any);
    expect(result.provider).toBe('openai');
    expect(result.audioBase64).toBe(Buffer.from([10, 20, 30]).toString('base64'));
    expect(result.byteSize).toBe(3);
    expect(result.format).toBe('mp3');
    const [url, init] = fetchFn.mock.calls[0] as [string, any];
    expect(url).toBe('https://api.openai.com/v1/audio/speech');
    expect(JSON.parse(init.body).voice).toBe('alloy');
  });

  it('elevenlabs uses xi-api-key and its own endpoint', async () => {
    const fetchFn = vi.fn(async () => bytesResponse([1, 2]));
    const result = await synthesizeSpeech(
      { ...baseConfig, ttsProvider: 'elevenlabs' },
      { text: 'hello', voice: 'voice-123' },
      fetchFn as any,
    );
    expect(result.provider).toBe('elevenlabs');
    expect(result.byteSize).toBe(2);
    const [url, init] = fetchFn.mock.calls[0] as [string, any];
    expect(url).toContain('api.elevenlabs.io/v1/text-to-speech/voice-123');
    expect(init.headers['xi-api-key']).toBe('el-test-key');
  });

  it('elevenlabs without key -> 503 not_configured', async () => {
    await expect(
      synthesizeSpeech({ ...baseConfig, ttsProvider: 'elevenlabs', elevenlabsApiKey: '' }, { text: 'hi' }, vi.fn() as any),
    ).rejects.toMatchObject({ code: 'not_configured', statusCode: 503 });
  });
});

describe('fetchAudioFromUrl', () => {
  it('rejects non-http(s) URLs', async () => {
    await expect(fetchAudioFromUrl('ftp://example.com/a.mp3', vi.fn() as any)).rejects.toBeInstanceOf(ProviderError);
  });

  it('rejects a URL that does not return audio', async () => {
    const fetchFn = vi.fn(async () => new Response('nope', { status: 404 }));
    await expect(fetchAudioFromUrl('https://example.com/a.mp3', fetchFn as any)).rejects.toMatchObject({ statusCode: 502 });
  });

  it('returns bytes for a successful fetch', async () => {
    const fetchFn = vi.fn(async () => bytesResponse([9, 9, 9]));
    const buf = await fetchAudioFromUrl('https://example.com/a.mp3', fetchFn as any);
    expect(buf).toEqual(Buffer.from([9, 9, 9]));
  });
});
