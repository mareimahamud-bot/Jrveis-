import { FetchFn, ProviderError, notConfigured } from '../voice/provider-error';

export interface ResearchResult {
  title: string;
  link: string;
  source: string;
  snippet?: string;
  abstract?: string;
  year?: number;
  authors?: string[];
}

export interface ResearchQueryInput {
  query: string;
  sources?: string[];
  maxResults?: number;
}

export interface ResearchSearchResult {
  query: string;
  results: ResearchResult[];
  /** Which real providers actually returned results, in the order tried. */
  providersUsed: string[];
  /** Transparent note about how results were ranked / where they came from. */
  relevanceNote: string;
}

export interface ResearchConfig {
  pythonResearchUrl: string;
  serpApiKey: string;
  semanticScholarApiKey: string;
  ncbiApiKey: string;
}

function normalizeResults(raw: unknown, source: string): ResearchResult[] {
  if (!Array.isArray(raw)) return [];
  const out: ResearchResult[] = [];
  for (const item of raw as any[]) {
    if (!item || typeof item !== 'object') continue;
    const title = item.title ?? item.paperTitle ?? '';
    const link = item.link ?? item.url ?? item.openAccessPdf?.url ?? '';
    if (!title || !link) continue;
    out.push({
      title: String(title),
      link: String(link),
      source: item.source ?? source,
      snippet: item.snippet ?? item.abstract ?? undefined,
      abstract: item.abstract ?? undefined,
      year: typeof item.year === 'number' ? item.year : undefined,
      authors: Array.isArray(item.authors)
        ? item.authors.map((a: any) => (typeof a === 'string' ? a : a?.name)).filter(Boolean)
        : undefined,
    });
  }
  return out;
}

/** Fetch with a short timeout (AbortController). Returns null on timeout/network error. */
async function fetchWithTimeout(
  fetchFn: FetchFn,
  url: string,
  init: RequestInit | undefined,
  timeoutMs: number,
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, { ...init, signal: controller.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * (a) The python-research service. Returns null when it is unreachable, its
 * health check fails, or it reports not_configured — the caller then falls
 * through to the direct providers instead of surfacing fabricated results.
 */
export async function queryPythonResearch(
  baseUrl: string,
  input: ResearchQueryInput,
  fetchFn: FetchFn = fetch,
): Promise<ResearchResult[] | null> {
  if (!baseUrl) return null;
  const root = baseUrl.replace(/\/$/, '');
  const health = await fetchWithTimeout(fetchFn, `${root}/health`, undefined, 2000);
  if (!health || !health.ok) return null;
  const res = await fetchWithTimeout(
    fetchFn,
    `${root}/v1/research/search`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: input.query,
        sources: input.sources ?? [],
        max_results: input.maxResults ?? 10,
      }),
    },
    5000,
  );
  if (!res || !res.ok) return null;
  const data: any = await res.json().catch(() => null);
  if (!data) return null;
  if (data.status === 'not_configured') return null;
  const raw = data.results ?? data.papers ?? data.items ?? [];
  const results = normalizeResults(raw, 'python-research');
  return results.length > 0 ? results : null;
}

/** (b) Semantic Scholar Graph API — works without a key (lower rate limits). */
export async function querySemanticScholar(
  query: string,
  maxResults: number,
  apiKey: string | undefined,
  fetchFn: FetchFn = fetch,
): Promise<ResearchResult[]> {
  const params = new URLSearchParams({
    query,
    limit: String(Math.min(maxResults, 100)),
    fields: 'title,abstract,url,year,authors',
  });
  const headers: Record<string, string> = {};
  if (apiKey?.trim()) headers['x-api-key'] = apiKey;
  const res = await fetchFn(`https://api.semanticscholar.org/graph/v1/paper/search?${params}`, { headers });
  if (!res.ok) {
    throw new ProviderError({
      message: `Semantic Scholar search failed (HTTP ${res.status}).`,
      statusCode: 502,
      code: 'provider_error',
    });
  }
  const data: any = await res.json();
  return (data?.data ?? []).map((p: any) => ({
    title: p?.title ?? '',
    link: p?.url ?? '',
    source: 'semantic-scholar',
    abstract: p?.abstract ?? undefined,
    snippet: p?.abstract ?? undefined,
    year: typeof p?.year === 'number' ? p.year : undefined,
    authors: Array.isArray(p?.authors) ? p.authors.map((a: any) => a?.name).filter(Boolean) : undefined,
  })).filter((r: ResearchResult) => r.title && r.link);
}

/** (b) PubMed / NCBI E-utilities — esearch then esummary; key optional. */
export async function queryPubMed(
  query: string,
  maxResults: number,
  ncbiApiKey: string | undefined,
  fetchFn: FetchFn = fetch,
): Promise<ResearchResult[]> {
  const base = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
  const keyParams = ncbiApiKey?.trim() ? `&api_key=${encodeURIComponent(ncbiApiKey)}` : '';
  const searchParams = new URLSearchParams({ db: 'pubmed', term: query, retmax: String(maxResults), retmode: 'json' });
  const searchRes = await fetchFn(`${base}/esearch.fcgi?${searchParams}${keyParams}`);
  if (!searchRes.ok) {
    throw new ProviderError({ message: `PubMed search failed (HTTP ${searchRes.status}).`, statusCode: 502, code: 'provider_error' });
  }
  const searchData: any = await searchRes.json();
  const ids: string[] = searchData?.esearchresult?.idlist ?? [];
  if (ids.length === 0) return [];
  const summaryParams = new URLSearchParams({ db: 'pubmed', id: ids.join(','), retmode: 'json' });
  const sumRes = await fetchFn(`${base}/esummary.fcgi?${summaryParams}${keyParams}`);
  if (!sumRes.ok) {
    throw new ProviderError({ message: `PubMed summary fetch failed (HTTP ${sumRes.status}).`, statusCode: 502, code: 'provider_error' });
  }
  const sumData: any = await sumRes.json();
  const out: ResearchResult[] = [];
  for (const id of ids) {
    const doc = sumData?.result?.[id];
    if (!doc || !doc.title) continue;
    out.push({
      title: String(doc.title),
      link: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
      source: 'pubmed',
      snippet: undefined,
      year: doc.pubdate ? Number(String(doc.pubdate).slice(0, 4)) || undefined : undefined,
      authors: Array.isArray(doc.authors) ? doc.authors.map((a: any) => a?.name).filter(Boolean) : undefined,
    });
  }
  return out;
}

/** (b) SerpAPI web search — only when SERPAPI_API_KEY is set. */
export async function querySerpApi(
  query: string,
  maxResults: number,
  apiKey: string,
  fetchFn: FetchFn = fetch,
): Promise<ResearchResult[]> {
  const params = new URLSearchParams({ q: query, api_key: apiKey, num: String(Math.min(maxResults, 20)), engine: 'google' });
  const res = await fetchFn(`https://serpapi.com/search.json?${params}`);
  if (!res.ok) {
    throw new ProviderError({ message: `SerpAPI search failed (HTTP ${res.status}).`, statusCode: 502, code: 'provider_error' });
  }
  const data: any = await res.json();
  return (data?.organic_results ?? []).map((r: any) => ({
    title: r?.title ?? '',
    link: r?.link ?? '',
    source: 'serpapi',
    snippet: r?.snippet ?? undefined,
  })).filter((r: ResearchResult) => r.title && r.link);
}

function wantsSource(requested: string[] | undefined, ...names: string[]): boolean {
  if (!requested || requested.length === 0) return true;
  const lower = requested.map((s) => s.toLowerCase());
  return names.some((n) => lower.includes(n));
}

/**
 * Real retrieval, in order: (a) python-research service when reachable,
 * (b) direct providers (Semantic Scholar, PubMed, SerpAPI when keyed).
 * Throws not_configured (503) when nothing is configured/reachable.
 * Results are the providers' own results, de-duplicated by link.
 */
export async function searchResearch(
  config: ResearchConfig,
  input: ResearchQueryInput,
  fetchFn: FetchFn = fetch,
): Promise<ResearchSearchResult> {
  const maxResults = input.maxResults ?? 10;
  const results: ResearchResult[] = [];
  const providersUsed: string[] = [];
  const seen = new Set<string>();
  const add = (provider: string, batch: ResearchResult[]) => {
    let added = 0;
    for (const r of batch) {
      if (seen.has(r.link)) continue;
      seen.add(r.link);
      results.push(r);
      added += 1;
      if (results.length >= maxResults) break;
    }
    if (added > 0 && !providersUsed.includes(provider)) providersUsed.push(provider);
  };

  // (a) python-research service first. A successful answer from it ends the
  // chain — the direct providers below are fallbacks, not supplements.
  if (wantsSource(input.sources, 'python-research', 'python', 'all')) {
    const py = await queryPythonResearch(config.pythonResearchUrl, input, fetchFn).catch(() => null);
    if (py) {
      add('python-research', py);
      return {
        query: input.query,
        results: results.slice(0, maxResults),
        providersUsed,
        relevanceNote:
          'Results are the python-research service\'s own results, in its relevance order. No result was fabricated and no ranking was invented by JARVIS.',
      };
    }
  }

  // (b) direct providers, unless the caller asked for specific sources only.
  if (results.length < maxResults && wantsSource(input.sources, 'semantic-scholar', 'semanticscholar', 'scientific', 'all')) {
    try {
      add('semantic-scholar', await querySemanticScholar(input.query, maxResults, config.semanticScholarApiKey, fetchFn));
    } catch {
      // A failing direct provider must not hide the others; fall through.
    }
  }
  if (results.length < maxResults && wantsSource(input.sources, 'pubmed', 'ncbi', 'scientific', 'all')) {
    try {
      add('pubmed', await queryPubMed(input.query, maxResults, config.ncbiApiKey, fetchFn));
    } catch {
      // Fall through to the next provider.
    }
  }
  if (
    results.length < maxResults &&
    config.serpApiKey?.trim() &&
    wantsSource(input.sources, 'serpapi', 'google-search', 'web', 'all')
  ) {
    try {
      add('serpapi', await querySerpApi(input.query, maxResults, config.serpApiKey, fetchFn));
    } catch {
      // Fall through; nothing more to try.
    }
  }

  if (results.length === 0) {
    const anyDirectPossible =
      wantsSource(input.sources, 'semantic-scholar', 'pubmed', 'scientific', 'all') ||
      Boolean(config.serpApiKey?.trim());
    throw notConfigured(
      'Live research retrieval',
      anyDirectPossible
        ? ['PYTHON_RESEARCH_URL (service reachable)', 'or a working network path to Semantic Scholar / PubMed / SerpAPI']
        : ['SERPAPI_API_KEY', 'PYTHON_RESEARCH_URL (service reachable)'],
    );
  }

  return {
    query: input.query,
    results: results.slice(0, maxResults),
    providersUsed,
    relevanceNote:
      'Results are the providers\' own results, in the providers\' relevance order (Semantic Scholar and PubMed rank by relevance; SerpAPI by Google ranking). No result was fabricated and no ranking was invented by JARVIS.',
  };
}
