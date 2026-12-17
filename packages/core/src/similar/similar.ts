import type { SearchFilters } from '../domain/query.js';
import type { SearchResult } from '../domain/result.js';
import type { SearchIndex } from '../ports/index.js';

export interface SimilarOptions {
  k?: number;
  filters?: SearchFilters;
  /** Restringe à mesma categoria do produto de origem (padrão: true). */
  sameCategory?: boolean;
}

/** "Veja também": vizinhos do embedding do produto no mesmo índice vetorial. */
export async function similarProducts(
  index: SearchIndex,
  model: string,
  productId: string,
  opts: SimilarOptions = {},
): Promise<SearchResult[] | undefined> {
  const k = opts.k ?? 10;
  const [vector, source] = await Promise.all([
    index.getEmbedding(model, productId),
    index.getProducts([productId]).then((m) => m.get(productId)),
  ]);
  if (!vector || !source) return undefined;

  const filters: SearchFilters = { ...opts.filters };
  if (opts.sameCategory !== false) filters.categories = [source.category];

  const hits = (await index.vectorSearch(model, vector, filters, k + 1)).filter((h) => h.id !== productId).slice(0, k);
  const products = await index.getProducts(hits.map((h) => h.id));
  return hits.flatMap((h) => {
    const product = products.get(h.id);
    return product ? [{ product, scores: { vector: h.score, rrf: 0 }, matchedBy: ['vector' as const] }] : [];
  });
}
