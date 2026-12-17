import type { SearchIndex } from '../ports/index.js';
import type { RankingSystem } from './run-eval.js';

/**
 * Baseline "busca tradicional": full-text (BM25 em memória / ts_rank_cd no Postgres)
 * com stemming, sem acentos e com stopwords PT-BR — sem sinônimos, spellcheck nem vetores.
 */
export function fulltextBaseline(index: SearchIndex): RankingSystem {
  return {
    name: 'full-text (baseline)',
    run: async (q, k) => (await index.textSearch(q, {}, k)).map((h) => h.id),
  };
}
