import type { ScoredHit } from '../ports/index.js';

export const RRF_K = 60;

export interface FusedHit {
  id: string;
  rrf: number;
  ranks: Record<string, number>;
  scores: Record<string, number>;
}

/**
 * Reciprocal Rank Fusion: score(d) = Σ 1 / (k + rank_i(d)), rank começando em 1.
 * Empates são desfeitos pela ordem de primeira aparição (estável).
 */
export function rrf(lists: Record<string, ScoredHit[]>, k = RRF_K): FusedHit[] {
  const fused = new Map<string, FusedHit>();
  for (const [name, hits] of Object.entries(lists)) {
    hits.forEach((h, i) => {
      let f = fused.get(h.id);
      if (!f) fused.set(h.id, (f = { id: h.id, rrf: 0, ranks: {}, scores: {} }));
      f.rrf += 1 / (k + i + 1);
      f.ranks[name] = i + 1;
      f.scores[name] = h.score;
    });
  }
  return [...fused.values()].sort((a, b) => b.rrf - a.rrf);
}
