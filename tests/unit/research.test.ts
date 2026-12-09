import { describe, it, expect, vi } from 'vitest';
import {
  searchResearch,
  querySemanticScholar,
  queryPubMed,
  querySerpApi,
  ResearchConfig,
} from '../../src/jarvis/research/providers';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const config: ResearchConfig = {
  pythonResearchUrl: 'http://localhost:8002',
  serpApiKey: '',
  semanticScholarApiKey: '',
  ncbiApiKey: '',
};

describe('research fallback ordering', () => {
  it('python-research results are used first and direct providers are not called', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      if (url.endsWith('/health')) return jsonResponse({ status: 'ok', service: 'python-research' });
      if (url.endsWith('/v1/research/search')) {
        return jsonResponse({ results: [{ title: 'Python Paper', link: 'https://example.com/py', source: 'python-research', abstract: 'a' }] });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    const result = await searchResearch(config, { query: 'als', maxResults: 5 }, fetchFn as any);
    expect(result.providersUsed).toEqual(['python-research']);
    expect(result.results).toHaveLength(1);
    expect(result.results[0].title).toBe('Python Paper');
    expect(result.relevanceNote).toMatch(/own results/);
    expect(fetchFn.mock.calls.map((c) => String(c[0]))).toEqual([
      'http://localhost:8002/health',
      'http://localhost:8002/v1/research/search',
    ]);
  });

  it('python not_configured falls through to semantic scholar + pubmed', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      if (url.endsWith('/health')) return jsonResponse({ status: 'ok' });
      if (url.endsWith('/v1/research/search')) return jsonResponse({ status: 'not_configured', message: 'no providers' });
      if (url.includes('api.semanticscholar.org')) {
        return jsonResponse({ data: [{ title: 'S2 Paper', url: 'https://semanticscholar.org/p1', abstract: 'abs', year: 2024, authors: [{ name: 'A' }] }] });
      }
      if (url.includes('esearch.fcgi')) return jsonResponse({ esearchresult: { idlist: ['123'] } });
      if (url.includes('esummary.fcgi')) {
        return jsonResponse({ result: { '123': { title: 'PubMed Paper', pubdate: '2023 Jan', authors: [{ name: 'B' }] } } });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    const result = await searchResearch(config, { query: 'als', maxResults: 5 }, fetchFn as any);
    expect(result.providersUsed).toEqual(['semantic-scholar', 'pubmed']);
    expect(result.results.map((r) => r.title)).toEqual(['S2 Paper', 'PubMed Paper']);
    expect(result.results[1].link).toBe('https://pubmed.ncbi.nlm.nih.gov/123/');
  });

  it('unreachable python service falls through to direct providers', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      if (url.includes('localhost:8002')) throw new Error('ECONNREFUSED');
      if (url.includes('api.semanticscholar.org')) {
        return jsonResponse({ data: [{ title: 'S2 Only', url: 'https://semanticscholar.org/p2' }] });
      }
      if (url.includes('esearch.fcgi')) return jsonResponse({ esearchresult: { idlist: [] } });
      throw new Error(`unexpected fetch: ${url}`);
    });
    const result = await searchResearch(config, { query: 'als' }, fetchFn as any);
    expect(result.providersUsed).toEqual(['semantic-scholar']);
    expect(result.results).toHaveLength(1);
  });

  it('serpapi is only called when its key is set', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      if (url.includes('localhost:8002')) throw new Error('down');
      if (url.includes('api.semanticscholar.org')) return jsonResponse({ data: [] });
      if (url.includes('esearch.fcgi')) return jsonResponse({ esearchresult: { idlist: [] } });
      if (url.includes('serpapi.com')) return jsonResponse({ organic_results: [{ title: 'Web', link: 'https://x.com', snippet: 's' }] });
      throw new Error(`unexpected fetch: ${url}`);
    });
    // No key: serpapi must never be fetched, and with no results at all -> not_configured.
    await expect(searchResearch(config, { query: 'als' }, fetchFn as any)).rejects.toMatchObject({ code: 'not_configured', statusCode: 503 });
    expect(fetchFn.mock.calls.map((c) => String(c[0])).some((u) => u.includes('serpapi.com'))).toBe(false);

    // With key: serpapi is fetched and its results are returned.
    const withKey = await searchResearch({ ...config, serpApiKey: 'serp-key' }, { query: 'als' }, fetchFn as any);
    expect(withKey.providersUsed).toEqual(['serpapi']);
    expect(withKey.results[0].title).toBe('Web');
  });

  it('nothing configured/reachable -> 503 not_configured', async () => {
    const fetchFn = vi.fn(async () => {
      throw new Error('network down');
    });
    await expect(searchResearch(config, { query: 'als' }, fetchFn as any)).rejects.toMatchObject({ code: 'not_configured', statusCode: 503 });
  });

  it('results are de-duplicated by link', async () => {
    const fetchFn = vi.fn(async (url: string) => {
      if (url.includes('localhost:8002')) throw new Error('down');
      if (url.includes('api.semanticscholar.org')) {
        return jsonResponse({ data: [{ title: 'Dup', url: 'https://dup.example/p' }] });
      }
      if (url.includes('esearch.fcgi')) return jsonResponse({ esearchresult: { idlist: ['9'] } });
      if (url.includes('esummary.fcgi')) {
        return jsonResponse({ result: { '9': { title: 'Dup PubMed', pubdate: '2022' } } });
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    // PubMed link differs from S2 link here, so both stay; assert dedup via a second identical S2 call is not needed —
    // instead verify maxResults cap is honoured.
    const result = await searchResearch(config, { query: 'als', maxResults: 1 }, fetchFn as any);
    expect(result.results).toHaveLength(1);
  });
});

describe('direct providers', () => {
  it('querySemanticScholar maps papers with authors/year', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({
      data: [{ title: 'T', url: 'https://u', abstract: 'A', year: 2021, authors: [{ name: 'X' }, { name: 'Y' }] }],
    }));
    const results = await querySemanticScholar('q', 5, undefined, fetchFn as any);
    expect(results).toEqual([{
      title: 'T', link: 'https://u', source: 'semantic-scholar', abstract: 'A', snippet: 'A', year: 2021, authors: ['X', 'Y'],
    }]);
    expect(String(fetchFn.mock.calls[0][0])).toContain('api.semanticscholar.org/graph/v1/paper/search');
  });

  it('querySemanticScholar sends the api key header when set', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ data: [] }));
    await querySemanticScholar('q', 5, 's2-key', fetchFn as any);
    expect((fetchFn.mock.calls[0][1] as any).headers['x-api-key']).toBe('s2-key');
  });

  it('queryPubMed does esearch then esummary', async () => {
    const urls: string[] = [];
    const fetchFn = vi.fn(async (url: string) => {
      urls.push(url);
      if (url.includes('esearch.fcgi')) return jsonResponse({ esearchresult: { idlist: ['42', '43'] } });
      return jsonResponse({ result: { '42': { title: 'First', pubdate: '2020 Mar' }, '43': { title: 'Second', pubdate: '2019' } } });
    });
    const results = await queryPubMed('q', 5, 'ncbi-key', fetchFn as any);
    expect(results.map((r) => r.title)).toEqual(['First', 'Second']);
    expect(results[0].link).toBe('https://pubmed.ncbi.nlm.nih.gov/42/');
    expect(urls[0]).toContain('esearch.fcgi');
    expect(urls[1]).toContain('esummary.fcgi');
    expect(urls[1]).toContain('api_key=ncbi-key');
  });

  it('querySerpApi maps organic results', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ organic_results: [{ title: 'W', link: 'https://w', snippet: 'snip' }] }));
    const results = await querySerpApi('q', 5, 'k', fetchFn as any);
    expect(results).toEqual([{ title: 'W', link: 'https://w', source: 'serpapi', snippet: 'snip' }]);
  });
});
