import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { similarProducts } from '../../../../packages/core/src/index.js';
import type { AppContext } from '../context.js';

const Params = z.object({ id: z.string().min(1).max(64) });
const Query = z.object({
  k: z.coerce.number().int().min(1).max(50).default(8),
  sameCategory: z.enum(['true', 'false']).default('true').transform((v) => v === 'true'),
});

export function similaresRoute(app: FastifyInstance, ctx: AppContext): void {
  app.get('/produtos/:id/similares', async (req, reply) => {
    const params = Params.safeParse(req.params);
    const query = Query.safeParse(req.query);
    if (!params.success || !query.success) return reply.code(400).send({ error: 'parâmetros inválidos' });

    const results = await similarProducts(ctx.deps.index, ctx.deps.embeddings.model, params.data.id, query.data);
    if (!results) return reply.code(404).send({ error: 'produto não encontrado' });
    return { productId: params.data.id, results };
  });
}
