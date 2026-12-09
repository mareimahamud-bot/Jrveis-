import { FastifyInstance } from 'fastify';
import { requireAuth } from '../auth-middleware';
import { z } from 'zod';
import { badRequest } from '../errors';
import { env } from '../../config/env';

export async function researchRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/research/status', { preHandler: [requireAuth] }, async (_request, reply) => {
    return reply.send({
      pythonResearchService: { url: env.PYTHON_RESEARCH_URL, configured: Boolean(env.PYTHON_RESEARCH_URL) },
      pythonDataService: { url: env.PYTHON_DATA_URL, configured: Boolean(env.PYTHON_DATA_URL) },
      webSearchProvider: { configured: false, note: 'No web search provider configured in this build. Register and connect a search provider (e.g., SerpAPI/Google CSE) before claiming live web research.' },
      scientificSources: { configured: false, note: 'No scientific database API keys configured (Semantic Scholar/PubMed/NCBI). Connect providers to enable live literature retrieval.' },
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

    // Honest response: no live external research provider is wired by default.
    return reply.status(503).send({
      status: 'not_configured',
      message: 'Live research retrieval is not configured. Connect a search/scientific provider and/or start the python-research service, then wire the adapter. No fabricated sources were generated.',
      query: parsed.data.query,
      requestedSources: parsed.data.sources ?? [],
      nextSteps: [
        'Configure a web search provider (e.g., SerpAPI) and store API key in secret manager/backend env',
        'Configure scientific APIs (Semantic Scholar/PubMed) if needed',
        'Start services/python-research and implement provider adapter call',
      ],
    });
  });
}
