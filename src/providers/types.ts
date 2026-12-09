export type ProviderCapability =
  | 'chat'
  | 'streaming'
  | 'tool_calling'
  | 'structured_output'
  | 'vision'
  | 'embeddings'
  | 'stt'
  | 'tts'
  | 'image_generation'
  | 'video_generation';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  name?: string;
  toolCallId?: string;
}

export interface ChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  responseFormat?: 'text' | 'json_object';
  metadata?: Record<string, unknown>;
}

export interface ChatCompletionResponse {
  provider: string;
  model: string;
  content: string;
  finishReason?: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  raw?: unknown;
}

export interface ProviderHealth {
  provider: string;
  ok: boolean;
  latencyMs?: number;
  message?: string;
  checkedAt: string;
}

export interface AIProviderAdapter {
  readonly name: string;
  readonly capabilities: readonly ProviderCapability[];
  isConfigured(): boolean;
  chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse>;
  healthCheck(): Promise<ProviderHealth>;
}
