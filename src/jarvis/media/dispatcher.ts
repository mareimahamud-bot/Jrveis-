import { env } from '../../config/env';
import { FetchFn, notConfigured, unsupportedProvider } from '../voice/provider-error';
import { generateImageWithOpenAI, generateImageWithStability, GenerateImageInput, GenerateImageResult } from './image';
import { generateVideoWithRunway, getRunwayTaskStatus, GenerateVideoInput, GenerateVideoResult } from './video';

export type { GenerateImageInput, GenerateImageResult, GeneratedImage } from './image';
export type { GenerateVideoInput, GenerateVideoResult } from './video';
export { getRunwayTaskStatus } from './video';

export const SUPPORTED_IMAGE_PROVIDERS = ['openai', 'stability'] as const;
export const SUPPORTED_VIDEO_PROVIDERS = ['runway'] as const;

export interface MediaConfig {
  imageProvider: string;
  videoProvider: string;
  audioProvider: string;
  threeDProvider: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  stabilityApiKey: string;
  runwayApiKey: string;
}

export function mediaConfigFromEnv(): MediaConfig {
  return {
    imageProvider: env.IMAGE_PROVIDER,
    videoProvider: env.VIDEO_PROVIDER,
    audioProvider: env.AUDIO_PROVIDER,
    threeDProvider: env.THREED_PROVIDER,
    openaiApiKey: env.OPENAI_API_KEY ?? '',
    openaiBaseUrl: env.OPENAI_BASE_URL,
    stabilityApiKey: env.STABILITY_API_KEY ?? '',
    runwayApiKey: env.RUNWAY_API_KEY ?? '',
  };
}

export async function generateImage(
  config: MediaConfig,
  input: GenerateImageInput,
  fetchFn: FetchFn = fetch,
): Promise<GenerateImageResult> {
  const provider = (config.imageProvider ?? 'none').toLowerCase();
  if (provider === 'none' || provider === '') {
    throw notConfigured('Image generation', ['IMAGE_PROVIDER', 'OPENAI_API_KEY or STABILITY_API_KEY']);
  }
  if (provider === 'openai') {
    return generateImageWithOpenAI({ apiKey: config.openaiApiKey, baseUrl: config.openaiBaseUrl, input, fetchFn });
  }
  if (provider === 'stability') {
    return generateImageWithStability({ apiKey: config.stabilityApiKey, input, fetchFn });
  }
  throw unsupportedProvider('image generation', provider, [...SUPPORTED_IMAGE_PROVIDERS]);
}

export async function generateVideo(
  config: MediaConfig,
  input: GenerateVideoInput,
  fetchFn: FetchFn = fetch,
): Promise<GenerateVideoResult> {
  const provider = (config.videoProvider ?? 'none').toLowerCase();
  if (provider === 'none' || provider === '') {
    throw notConfigured('Video generation', ['VIDEO_PROVIDER', 'RUNWAY_API_KEY']);
  }
  if (provider === 'runway') {
    return generateVideoWithRunway({ apiKey: config.runwayApiKey, input, fetchFn });
  }
  throw unsupportedProvider('video generation', provider, [...SUPPORTED_VIDEO_PROVIDERS]);
}

/**
 * Audio generation: no provider is wired in this build. Honest failure —
 * do not invent a provider. (Future: ElevenLabs music / python-media service.)
 */
export function generateAudioNotConfigured(): never {
  throw notConfigured('Audio generation', ['AUDIO_PROVIDER', 'a wired audio provider — none is implemented in this build']);
}

export async function getVideoTaskStatus(
  config: MediaConfig,
  taskId: string,
  fetchFn: FetchFn = fetch,
): Promise<{ taskId: string; status: string; output?: string[]; failure?: string; raw: unknown }> {
  const provider = (config.videoProvider ?? 'none').toLowerCase();
  if (provider === 'runway') {
    return getRunwayTaskStatus({ apiKey: config.runwayApiKey, taskId, fetchFn });
  }
  throw unsupportedProvider('video task status', provider, [...SUPPORTED_VIDEO_PROVIDERS]);
}
