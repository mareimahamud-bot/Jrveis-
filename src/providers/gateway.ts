import { env } from '../config/env';
import { logger } from '../monitoring/logger';
import { AIProviderAdapter, ChatCompletionRequest, ChatCompletionResponse, ProviderHealth } from './types';
import { OpenAIAdapter } from './openai-adapter';
import { AnthropicAdapter } from './anthropic-adapter';
import { GeminiAdapter } from './gemini-adapter';
import { OllamaAdapter } from './ollama-adapter';

export class ProviderGateway {
  private readonly adapters: Map<string, AIProviderAdapter>;

  constructor() {
    const list: AIProviderAdapter[] = [
      new OpenAIAdapter(),
      new AnthropicAdapter(),
      new GeminiAdapter(),
      new OllamaAdapter(),
    ];
    this.adapters = new Map(list.map((a) => [a.name, a]));
  }

  listProviders(): Array<{ name: string; configured: boolean; capabilities: string[] }> {
    return Array.from(this.adapters.values()).map((a) => ({
      name: a.name,
      configured: a.isConfigured(),
      capabilities: [...a.capabilities],
    }));
  }

  get(name: string): AIProviderAdapter | undefined {
    return this.adapters.get(name);
  }

  getDefaultAdapter(): AIProviderAdapter | undefined {
    const preferred = this.adapters.get(env.DEFAULT_LLM_PROVIDER);
    if (preferred?.isConfigured()) return preferred;
    // Fallback: first configured provider.
    for (const adapter of this.adapters.values()) {
      if (adapter.isConfigured()) return adapter;
    }
    // Last resort: return preferred even if not configured so caller gets a clear error.
    return preferred;
  }

  async chat(request: ChatCompletionRequest & { provider?: string }): Promise<ChatCompletionResponse> {
    const requested = request.provider ?? env.DEFAULT_LLM_PROVIDER;
    const primary = this.adapters.get(requested) ?? this.getDefaultAdapter();
    if (!primary) {
      throw new Error('No AI providers are registered');
    }

    const candidates: AIProviderAdapter[] = [primary];
    for (const adapter of this.adapters.values()) {
      if (adapter.name !== primary.name && adapter.isConfigured()) candidates.push(adapter);
    }

    let lastError: unknown;
    for (const adapter of candidates) {
      if (!adapter.isConfigured()) {
        lastError = new Error(`Provider ${adapter.name} is not configured`);
        continue;
      }
      try {
        return await adapter.chat(request);
      } catch (err) {
        lastError = err;
        logger.warn({ err, provider: adapter.name }, 'Provider chat failed; trying next fallback');
      }
    }

    throw lastError instanceof Error ? lastError : new Error('All providers failed');
  }

  async health(): Promise<ProviderHealth[]> {
    const results = await Promise.all(Array.from(this.adapters.values()).map((a) => a.healthCheck()));
    return results;
  }
}

export const providerGateway = new ProviderGateway();
