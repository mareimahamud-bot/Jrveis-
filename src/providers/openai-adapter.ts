import { env } from '../config/env';
import { AIProviderAdapter, ChatCompletionRequest, ChatCompletionResponse, ProviderHealth } from './types';

export class OpenAIAdapter implements AIProviderAdapter {
  readonly name = 'openai';
  readonly capabilities = ['chat', 'streaming', 'tool_calling', 'structured_output', 'vision'] as const;

  isConfigured(): boolean {
    return Boolean(env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim().length > 0);
  }

  async chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('OpenAI provider is not configured (missing OPENAI_API_KEY)');
    }

    const res = await fetch(`${env.OPENAI_BASE_URL.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        temperature: request.temperature ?? 0.2,
        max_tokens: request.maxTokens,
        response_format: request.responseFormat === 'json_object' ? { type: 'json_object' } : undefined,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`OpenAI chat failed (${res.status}): ${text.slice(0, 500)}`);
    }

    const data: any = await res.json();
    const content = data?.choices?.[0]?.message?.content ?? '';
    return {
      provider: this.name,
      model: data?.model ?? request.model,
      content,
      finishReason: data?.choices?.[0]?.finish_reason,
      usage: {
        promptTokens: data?.usage?.prompt_tokens,
        completionTokens: data?.usage?.completion_tokens,
        totalTokens: data?.usage?.total_tokens,
      },
      raw: data,
    };
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();
    if (!this.isConfigured()) {
      return { provider: this.name, ok: false, message: 'Not configured (OPENAI_API_KEY missing)', checkedAt: new Date().toISOString() };
    }
    try {
      // Lightweight models endpoint check; does not generate tokens.
      const res = await fetch(`${env.OPENAI_BASE_URL.replace(/\/$/, '')}/models`, {
        headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
      });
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
