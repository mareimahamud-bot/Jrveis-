import { env } from '../../config/env';
import { searchResearch, ResearchConfig, ResearchQueryInput, ResearchSearchResult } from './providers';

export * from './providers';

export function researchConfigFromEnv(): ResearchConfig {
  return {
    pythonResearchUrl: env.PYTHON_RESEARCH_URL,
    serpApiKey: env.SERPAPI_API_KEY ?? '',
    semanticScholarApiKey: env.SEMANTIC_SCHOLAR_API_KEY ?? '',
    ncbiApiKey: env.NCBI_API_KEY ?? '',
  };
}

export async function runResearchQuery(
  input: ResearchQueryInput,
  fetchFn: typeof fetch = fetch,
): Promise<ResearchSearchResult> {
  return searchResearch(researchConfigFromEnv(), input, fetchFn);
}
