import { env } from '../config/env';
import { AIProviderAdapter, ChatCompletionRequest, ChatCompletionResponse, ProviderHealth } from './types';

export class GeminiAdapter implements AIProviderAdapter {
  readonly name = 'gemini';
  readonly capabilities = ['chat', 'streaming', 'tool_calling', 'vision'] as const;

  isConfigured(): boolean {
    return Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0);
  }

  async chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    if (!this.isConfigured()) {
      throw new Error('Gemini provider is not configured (missing GEMINI_API_KEY)');
    }

    const system = request.messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const contents = request.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const url = `${env.GEMINI_BASE_URL.replace(/\/$/, '')}/v1beta/models/${encodeURIComponent(request.model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        contents,
        generationConfig: {
          temperature: request.temperature ?? 0.2,
          maxOutputTokens: request.maxTokens,
        },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Gemini chat failed (${res.status}): ${text.slice(0, 500)}`);
    }

    const data: any = await res.json();
    const content = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('') ?? '';
    return {
      provider: this.name,
      model: request.model,
      content,
      finishReason: data?.candidates?.[0]?.finishReason,
      usage: {
        promptTokens: data?.usageMetadata?.promptTokenCount,
        completionTokens: data?.usageMetadata?.candidatesTokenCount,
        totalTokens: data?.usageMetadata?.totalTokenCount,
      },
      raw: data,
    };
  }

  async healthCheck(): Promise<ProviderHealth> {
    const started = Date.now();
    if (!this.isConfigured()) {
      return { provider: this.name, ok: false, message: 'Not configured (GEMINI_API_KEY missing)', checkedAt: new Date().toISOString() };
    }
    return { provider: this.name, ok: true, latencyMs: Date.now() - started, message: 'Configured (no lightweight health endpoint; will verify on first call)', checkedAt: new Date().toISOString() };
  }
}
