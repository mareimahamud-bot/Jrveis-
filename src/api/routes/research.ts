import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { z } from 'zod';
import { badRequest } from '../errors';
import { env } from '../../config/env';
import { ProviderError } from '../../jarvis/voice/provider-error';
import { runResearchQuery } from '../../jarvis/research/index';

export async function researchRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/research/status', { preHandler: [requireAuth] }, async (_request, reply) => {
    return reply.send({
      pythonResearchService: { url: env.PYTHON_RESEARCH_URL, configured: Boolean(env.PYTHON_RESEARCH_URL) },
      pythonDataService: { url: env.PYTHON_DATA_URL, configured: Boolean(env.PYTHON_DATA_URL) },
      webSearchProvider: { configured: Boolean(env.SERPAPI_API_KEY), provider: env.SERPAPI_API_KEY ? 'serpapi' : 'none', note: 'Set SERPAPI_API_KEY to enable SerpAPI web search.' },
      scientificSources: {
        semanticScholar: { configured: true, note: 'Works without a key (lower rate limits); SEMANTIC_SCHOLAR_API_KEY raises limits.' },
        pubmed: { configured: true, note: 'Works without a key; NCBI_API_KEY raises rate limits.' },
      },
    });
  });

  app.post('/api/v1/research/query', { preHandler: [requireAuth] }, async (request, reply) => {
    const schema = z.object({
      query: z.string().min(1).max(2000),
      sources: z.array(z.string()).optional(),
      maxResults: z.number().int().min(1).max(50).optional(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw badRequest('Invalid research query', parsed.error.flatten());

    try {
      const result = await runResearchQuery({
        query: parsed.data.query,
        sources: parsed.data.sources,
        maxResults: parsed.data.maxResults,
      });
      return reply.send(result);
    } catch (err) {
      if (err instanceof ProviderError) {
        return reply.status(err.statusCode).send({
          status: err.code,
          message: err.message,
          query: parsed.data.query,
          requestedSources: parsed.data.sources ?? [],
          ...(err.requiredConfig ? { requiredConfig: err.requiredConfig } : {}),
        });
      }
      throw err;
    }
  });
}
