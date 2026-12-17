import type { SearchResult } from '../domain/result.js';
import type { Reranker } from '../ports/reranker.js';

export const RERANK_TOP_N = 20;

/**
 * Reordena os top-N pela nota do reranker (empate → ordem RRF original).
 * Em caso de falha do LLM, devolve a ordem original: rerank nunca derruba a busca.
 */
export async function applyRerank(
  reranker: Reranker,
  query: string,
  results: SearchResult[],
  topN = RERANK_TOP_N,
): Promise<{ results: SearchResult[]; error?: string }> {
  const head = results.slice(0, topN);
  const tail = results.slice(topN);
  try {
    const scores = new Map((await reranker.rerank(query, head.map((r) => r.product))).map((s) => [s.id, s.score]));
    const reranked = head
      .map((r, i) => ({ r: { ...r, scores: { ...r.scores, rerank: scores.get(r.product.id) ?? 0 } }, i }))
      .sort((a, b) => b.r.scores.rerank - a.r.scores.rerank || a.i - b.i)
      .map((x) => x.r);
    return { results: [...reranked, ...tail] };
  } catch (err) {
    return { results, error: err instanceof Error ? err.message : String(err) };
  }
}
