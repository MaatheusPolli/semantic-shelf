import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { search, suggestAlternatives } from '../../../../packages/core/src/index.js';
import type { AppContext } from '../context.js';

const csv = z
  .string()
  .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean))
  .optional();
const bool = z.enum(['true', 'false']).transform((v) => v === 'true').optional();

export const BuscarQuery = z.object({
  q: z.string().max(200).default(''),
  mode: z.enum(['text', 'vector', 'hybrid']).default('hybrid'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  rerank: bool,
  understand: bool,
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  brands: csv,
  categories: csv,
  inStock: bool,
});

export function buscarRoute(app: FastifyInstance, ctx: AppContext): void {
  app.get('/buscar', async (req, reply) => {
    const parsed = BuscarQuery.safeParse(req.query);
    if (!parsed.success) return reply.code(400).send({ error: 'parâmetros inválidos', issues: parsed.error.issues });
    const { q, mode, page, pageSize, rerank, understand, ...f } = parsed.data;

    const filters = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined));
    const res = await search(ctx.deps, { q, mode, page, pageSize, rerank: rerank ?? false, understand: understand ?? true, filters });

    const suggestions = res.results.length === 0 && q.trim()
      ? await suggestAlternatives(ctx.deps.index, ctx.deps.embeddings, res.interpreted?.text || q, res.interpreted?.filters ?? filters)
      : [];
    return { ...res, suggestions, rerankAvailable: Boolean(ctx.deps.reranker) };
  });
}
