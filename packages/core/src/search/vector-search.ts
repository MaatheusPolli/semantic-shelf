import type { SearchFilters } from '../domain/query.js';
import type { EmbeddingProvider } from '../ports/embedding.js';
import type { ScoredHit, SearchIndex } from '../ports/index.js';

export async function vectorSearch(
  index: SearchIndex,
  provider: EmbeddingProvider,
  q: string,
  filters: SearchFilters,
  k: number,
): Promise<ScoredHit[]> {
  const { vectors } = await provider.embed([q], 'query');
  return index.vectorSearch(provider.model, vectors[0]!, filters, k);
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
