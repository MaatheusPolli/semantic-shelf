import type { SearchFilters } from '../domain/query.js';
import type { SearchIndex } from '../ports/index.js';
import type { EmbeddingProvider } from '../ports/embedding.js';
import { vectorSearch } from './vector-search.js';

export interface Suggestion {
  q: string;
  /** Por que esta sugestão foi feita — exibido na UI. */
  reason: 'sem-filtros' | 'categoria-proxima';
  filters?: SearchFilters;
}

/**
 * Busca vazia inteligente (RF08): quando nada casa, propõe (1) a mesma consulta sem os
 * filtros que a zeraram e (2) as subcategorias mais próximas no espaço vetorial, ignorando filtros.
 */
export async function suggestAlternatives(
  index: SearchIndex,
  embeddings: EmbeddingProvider,
  q: string,
  filters: SearchFilters,
  max = 4,
): Promise<Suggestion[]> {
  const out: Suggestion[] = [];
  const hasFilters = Object.values(filters).some((v) => v !== undefined && (!Array.isArray(v) || v.length > 0));
  if (hasFilters && q.trim()) {
    const probe = await index.textSearch(q, {}, 1);
    if (probe.length > 0) out.push({ q, reason: 'sem-filtros', filters: {} });
  }

  const hits = await vectorSearch(index, embeddings, q, {}, 30);
  const products = await index.getProducts(hits.map((h) => h.id));
  const seen = new Set<string>();
  for (const h of hits) {
    const p = products.get(h.id);
    const label = p?.subcategory ?? p?.category;
    if (!label || seen.has(label)) continue;
    seen.add(label);
    out.push({ q: label.toLowerCase(), reason: 'categoria-proxima' });
    if (out.length >= max) break;
  }
  return out;
}
