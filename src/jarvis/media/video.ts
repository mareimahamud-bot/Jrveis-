import { FetchFn, ProviderError, missingKey, providerHttpError } from '../voice/provider-error';

export interface GenerateVideoInput {
  prompt: string;
  /** Seconds; Runway gen4_turbo accepts 5 or 10. Defaults to 5. */
  durationSeconds?: number;
  /** e.g. '1280:720' | '720:1280' | '1104:832'. Defaults to '1280:720'. */
  aspectRatio?: string;
}

export interface GenerateVideoResult {
  provider: 'runway';
  /** The provider's real task id — poll the provider for completion; NOT a finished video. */
  taskId: string;
  status: string;
  /** Raw provider status payload fields that were returned, if any. */
  raw?: Record<string, unknown>;
}

/**
 * Runway text-to-video (Gen-4 Turbo, POST /v1/text_to_video).
 * Async by design: this starts a real generation task and returns the
 * provider's task id + status. It never claims a finished video exists.
 */
export async function generateVideoWithRunway(
  opts: {
    apiKey: string;
    input: GenerateVideoInput;
    fetchFn?: FetchFn;
  },
): Promise<GenerateVideoResult> {
  const fetchFn = opts.fetchFn ?? fetch;
  if (!opts.apiKey?.trim()) throw missingKey('runway', ['RUNWAY_API_KEY']);
  const duration = opts.input.durationSeconds === 10 ? 10 : 5;
  const res = await fetchFn('https://api.dev.runwayml.com/v1/text_to_video', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opts.apiKey}`,
      'X-Runway-Version': '2024-11-06',
    },
    body: JSON.stringify({
      promptText: opts.input.prompt,
      model: 'gen4_turbo',
      ratio: opts.input.aspectRatio ?? '1280:720',
      duration,
    }),
  });
  if (!res.ok) throw await providerHttpError('runway', 'video generation', res);
  const data: any = await res.json();
  if (!data?.id) {
    throw new ProviderError({ message: 'Runway video generation returned no task id.', statusCode: 502, code: 'provider_error' });
  }
  return { provider: 'runway', taskId: data.id, status: data.status ?? 'PENDING', raw: data };
}

/** Poll a Runway task for its current status / output (no video is fabricated). */
export async function getRunwayTaskStatus(
  opts: { apiKey: string; taskId: string; fetchFn?: FetchFn },
): Promise<{ taskId: string; status: string; output?: string[]; failure?: string; raw: unknown }> {
  const fetchFn = opts.fetchFn ?? fetch;
  if (!opts.apiKey?.trim()) throw missingKey('runway', ['RUNWAY_API_KEY']);
  const res = await fetchFn(`https://api.dev.runwayml.com/v1/tasks/${encodeURIComponent(opts.taskId)}`, {
    headers: { Authorization: `Bearer ${opts.apiKey}`, 'X-Runway-Version': '2024-11-06' },
  });
  if (!res.ok) throw await providerHttpError('runway', 'video task status', res);
  const data: any = await res.json();
  return {
    taskId: data?.id ?? opts.taskId,
    status: data?.status ?? 'UNKNOWN',
    output: data?.output,
    failure: data?.failure,
    raw: data,
  };
}
