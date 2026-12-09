import { env } from '../config/env';
import { AIProviderAdapter, ChatCompletionRequest, ChatCompletionResponse, ProviderHealth } from './types';

export class OllamaAdapter implements AIProviderAdapter {
  readonly name = 'ollama';
  readonly capabilities = ['chat', 'streaming'] as const;

  isConfigured(): boolean {
    // Ollama is considered "configured" if a base URL is set; availability is checked via health.
    return Boolean(env.OLLAMA_BASE_URL && env.OLLAMA_BASE_URL.trim().length > 0);
  }

  async chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('Ollama provider is not configured (missing OLLAMA_BASE_URL)');
    }

    const res = await fetch(`${env.OLLAMA_BASE_URL.replace(/\/$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        stream: false,
        options: {
          temperature: request.temperature ?? 0.2,
          num_predict: request.maxTokens,
        },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Ollama chat failed (${res.status}): ${text.slice(0, 500)}`);
    }

    const data: any = await res.json();
    return {
      provider: this.name,
      model: data?.model ?? request.model,
      content: data?.message?.content ?? '',
      finishReason: data?.done_reason,
      usage: {
        promptTokens: data?.prompt_eval_count,
        completionTokens: data?.eval_count,
        totalTokens: (data?.prompt_eval_count ?? 0) + (data?.eval_count ?? 0),
      },
      raw: data,
    };
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();
    if (!this.isConfigured()) {
      return { provider: this.name, ok: false, message: 'Not configured (OLLAMA_BASE_URL missing)', checkedAt: new Date().toISOString() };
    }
    try {
      const res = await fetch(`${env.OLLAMA_BASE_URL.replace(/\/$/, '')}/api/tags`);
      return {
        provider: this.name,
        ok: res.ok,
        latencyMs: Date.now() - started,
        message: res.ok ? 'OK' : `HTTP ${res.status}`,
        checkedAt: new Date().toISOString(),
      };
    } catch (err: any) {
      return { provider: this.name, ok: false, latencyMs: Date.now() - started, message: err?.message ?? 'error', checkedAt: new Date().toISOString() };
    }
  }
}
