import { FetchFn, ProviderError, missingKey, providerHttpError } from '../voice/provider-error';

export interface GenerateImageInput {
  prompt: string;
  /** e.g. '1024x1024' | '1792x1024' | '1024x1792' (OpenAI). Stability ignores size and returns 1024x1024-ish output. */
  size?: string;
  style?: string;
  n?: number;
}

export interface GeneratedImage {
  /** Provider-hosted URL (OpenAI) — present when the provider returns one. */
  url?: string;
  /** Real image bytes from the provider, base64 (Stability). */
  imageBase64?: string;
  format?: string;
  revisedPrompt?: string;
}

export interface GenerateImageResult {
  provider: 'openai' | 'stability';
  images: GeneratedImage[];
}

/**
 * OpenAI Images (dall-e-3). Returns the provider's real image URL.
 * dall-e-3 only supports n=1, so n is clamped to 1.
 */
export async function generateImageWithOpenAI(
  opts: {
    apiKey: string;
    baseUrl: string;
    input: GenerateImageInput;
    fetchFn?: FetchFn;
  },
): Promise<GenerateImageResult> {
  const fetchFn = opts.fetchFn ?? fetch;
  if (!opts.apiKey?.trim()) throw missingKey('openai', ['OPENAI_API_KEY']);
  const size = opts.input.size ?? '1024x1024';
  const allowedSizes = ['1024x1024', '1792x1024', '1024x1792'];
  const res = await fetchFn(`${opts.baseUrl.replace(/\/$/, '')}/images/generations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${opts.apiKey}` },
    body: JSON.stringify({
      model: 'dall-e-3',
      prompt: opts.input.style ? `${opts.input.prompt} (style: ${opts.input.style})` : opts.input.prompt,
      size: allowedSizes.includes(size) ? size : '1024x1024',
      n: 1,
      response_format: 'url',
    }),
  });
  if (!res.ok) throw await providerHttpError('openai', 'image generation', res);
  const data: any = await res.json();
  const images: GeneratedImage[] = (data?.data ?? []).map((d: any) => ({
    url: d?.url,
    revisedPrompt: d?.revised_prompt,
  }));
  if (images.length === 0 || !images[0]?.url) {
    throw new ProviderError({ message: 'OpenAI image generation returned no image URL.', statusCode: 502, code: 'provider_error' });
  }
  return { provider: 'openai', images };
}

/**
 * Stability AI image generation (Stable Image Core, v2beta).
 * Returns the provider's real PNG bytes as base64 — never a placeholder URL.
 */
export async function generateImageWithStability(
  opts: {
    apiKey: string;
    input: GenerateImageInput;
    fetchFn?: FetchFn;
  },
): Promise<GenerateImageResult> {
  const fetchFn = opts.fetchFn ?? fetch;
  if (!opts.apiKey?.trim()) throw missingKey('stability', ['STABILITY_API_KEY']);
  const form = new FormData();
  form.append('prompt', opts.input.style ? `${opts.input.prompt} (style: ${opts.input.style})` : opts.input.prompt);
  form.append('output_format', 'png');
  const res = await fetchFn('https://api.stability.ai/v2beta/stable-image/generate/core', {
    method: 'POST',
    headers: { Authorization: `Bearer ${opts.apiKey}`, Accept: 'image/*' },
    body: form,
  });
  if (!res.ok) throw await providerHttpError('stability', 'image generation', res);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length === 0) {
    throw new ProviderError({ message: 'Stability AI returned an empty image response.', statusCode: 502, code: 'provider_error' });
  }
  return { provider: 'stability', images: [{ imageBase64: buf.toString('base64'), format: 'png' }] };
}
