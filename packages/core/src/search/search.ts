import type { SearchQuery } from '../domain/query.js';
import type { SearchResponse, SearchResult } from '../domain/result.js';
import type { EmbeddingProvider } from '../ports/embedding.js';
import type { ScoredHit, SearchIndex } from '../ports/index.js';
import type { Reranker } from '../ports/reranker.js';
import { RERANK_TOP_N, applyRerank } from './rerank.js';
import { rrf } from './rrf.js';
import { interpretQuery, type InterpretedQuery, type QueryUnderstanding } from './understand.js';
import { vectorSearch } from './vector-search.js';

export interface SearchDeps {
  index: SearchIndex;
  embeddings: EmbeddingProvider;
  /** Sinônimos, spellcheck e filtros implícitos. Ausente = consulta usada literalmente. */
  understanding?: QueryUnderstanding;
  /** Usado apenas quando a consulta pede `rerank: true`. */
  reranker?: Reranker;
  /** Candidatos buscados por lista antes da fusão. */
  candidates?: number;
  now?: () => number;
}

export async function search(
  deps: SearchDeps,
  query: SearchQuery,
): Promise<SearchResponse & { interpreted?: InterpretedQuery; rerankError?: string }> {
  const now = deps.now ?? (() => performance.now());
  const t0 = now();
  const mode = query.mode ?? 'hybrid';
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 10));
  const k = Math.max(deps.candidates ?? 100, page * pageSize);

  const interpreted = deps.understanding && query.understand !== false && query.q.trim()
    ? interpretQuery(deps.understanding, query.q, query.filters)
    : undefined;
  const filters = interpreted?.filters ?? query.filters ?? {};
  const vectorText = interpreted?.text || query.q.trim();
  const fullText = interpreted?.expanded || query.q.trim();

  const lists: Record<string, ScoredHit[]> = {};
  if (query.q.trim()) {
    const [vec, txt] = await Promise.all([
      mode !== 'text' && vectorText ? vectorSearch(deps.index, deps.embeddings, vectorText, filters, k) : undefined,
      mode !== 'vector' && fullText ? deps.index.textSearch(fullText, filters, k) : undefined,
    ]);
    if (vec) lists.vector = vec;
    if (txt) lists.text = txt;
  }

  const fused = rrf(lists);
  const doRerank = Boolean(query.rerank && deps.reranker);
  // com rerank, os top-N são reordenados antes de paginar
  const window = doRerank
    ? fused.slice(0, Math.max(RERANK_TOP_N, page * pageSize))
    : fused.slice((page - 1) * pageSize, page * pageSize);
  const products = await deps.index.getProducts(window.map((h) => h.id));
  let results: SearchResult[] = window.flatMap((h) => {
    const product = products.get(h.id);
    if (!product) return [];
    return [{
      product,
      scores: { vector: h.scores.vector, text: h.scores.text, rrf: h.rrf },
      matchedBy: (['vector', 'text'] as const).filter((m) => h.ranks[m] !== undefined),
    }];
  });

  let rerankError: string | undefined;
  if (doRerank) {
    const r = await applyRerank(deps.reranker!, interpreted?.original ?? query.q, results);
    results = r.results.slice((page - 1) * pageSize, page * pageSize);
    rerankError = r.error;
  }

  return {
    results,
    ...(rerankError ? { rerankError } : {}),
    total: fused.length,
    page,
    pageSize,
    tookMs: now() - t0,
    ...(interpreted ? { interpreted } : {}),
  };
}
