/**
 * Shared error type for real provider adapters (voice / media / research / OAuth).
 *
 * Adapters never fabricate a result. When a provider is unconfigured, its key
 * is missing, or its API call fails, they throw a ProviderError and the route
 * turns it into an honest `not_configured` / `provider_error` response.
 */
export class ProviderError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly requiredConfig?: string[];

  constructor(options: {
    message: string;
    statusCode?: number;
    code?: string;
    requiredConfig?: string[];
  }) {
    super(options.message);
    this.name = 'ProviderError';
    this.statusCode = options.statusCode ?? 502;
    this.code = options.code ?? 'provider_error';
    this.requiredConfig = options.requiredConfig;
  }
}

export function notConfigured(
  capability: string,
  requiredConfig: string[],
): ProviderError {
  return new ProviderError({
    message: `${capability} is not configured. Set ${requiredConfig.join(', ')} before using it. No fabricated result is returned.`,
    statusCode: 503,
    code: 'not_configured',
    requiredConfig,
  });
}

export function missingKey(provider: string, requiredConfig: string[]): ProviderError {
  return new ProviderError({
    message: `Provider '${provider}' is selected but its API key is missing. Set ${requiredConfig.join(', ')}.`,
    statusCode: 503,
    code: 'not_configured',
    requiredConfig,
  });
}

export function unsupportedProvider(
  capability: string,
  provider: string,
  supported: string[],
): ProviderError {
  return new ProviderError({
    message: `Provider '${provider}' is not supported for ${capability}. Supported providers: ${supported.join(', ') || 'none'}.`,
    statusCode: 400,
    code: 'unsupported_provider',
    requiredConfig: [],
  });
}

/** Read a provider error body (best effort) and turn it into a ProviderError. */
export async function providerHttpError(
  provider: string,
  operation: string,
  res: Response,
): Promise<ProviderError> {
  const text = await res.text().catch(() => '');
  return new ProviderError({
    message: `${provider} ${operation} failed (HTTP ${res.status}): ${text.slice(0, 500) || res.statusText}`,
    statusCode: 502,
    code: 'provider_error',
  });
}

export type FetchFn = typeof fetch;
