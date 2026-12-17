import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context.js';

export function healthRoute(app: FastifyInstance, ctx: AppContext): void {
  app.get('/health', async () => ({
    status: 'ok',
    backend: ctx.backend,
    embeddingModel: ctx.deps.embeddings.model,
    reranker: ctx.deps.reranker?.name ?? null,
  }));

  app.get('/facets', async () => ctx.facets);
}
