import { env } from '../config/env';
import { AIProviderAdapter, ChatCompletionRequest, ChatCompletionResponse, ProviderHealth } from './types';

export class AnthropicAdapter implements AIProviderAdapter {
  readonly name = 'anthropic';
  readonly capabilities = ['chat', 'streaming', 'tool_calling', 'vision'] as const;

  isConfigured(): boolean {
    return Boolean(env.ANTHROPIC_API_KEY && env.ANTHROPIC_API_KEY.trim().length > 0);
  }

  async chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('Anthropic provider is not configured (missing ANTHROPIC_API_KEY)');
    }

    const system = request.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const messages = request.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }));

    const res = await fetch(`${env.ANTHROPIC_BASE_URL.replace(/\/$/, '')}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: request.model,
        system: system || undefined,
        messages,
        max_tokens: request.maxTokens ?? 1024,
        temperature: request.temperature ?? 0.2,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Anthropic chat failed (${res.status}): ${text.slice(0, 500)}`);
    }

    const data: any = await res.json();
    const content = Array.isArray(data?.content)
      ? data.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n')
      : '';
    return {
      provider: this.name,
      model: data?.model ?? request.model,
      content,
      finishReason: data?.stop_reason,
      usage: {
        promptTokens: data?.usage?.input_tokens,
        completionTokens: data?.usage?.output_tokens,
        totalTokens: (data?.usage?.input_tokens ?? 0) + (data?.usage?.output_tokens ?? 0),
      },
      raw: data,
    };
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();
    if (!this.isConfigured()) {
      return { provider: this.name, ok: false, message: 'Not configured (ANTHROPIC_API_KEY missing)', checkedAt: new Date().toISOString() };
    }
    // Anthropic has no free lightweight health endpoint; we report configured status.
    return { provider: this.name, ok: true, latencyMs: Date.now() - started, message: 'Configured (no lightweight health endpoint; will verify on first call)', checkedAt: new Date().toISOString() };
  }
}
