/** Reciprocal rank do primeiro item com relevância ≥ minRel (0 se nenhum). */
export function reciprocalRank(ranked: string[], judgments: Map<string, number>, minRel = 2): number {
  const i = ranked.findIndex((id) => (judgments.get(id) ?? 0) >= minRel);
  return i === -1 ? 0 : 1 / (i + 1);
}

/** Fração dos itens relevantes (≥ minRel) presentes nos top-k. */
export function recallAtK(ranked: string[], judgments: Map<string, number>, k = 20, minRel = 2): number {
  const relevant = [...judgments].filter(([, r]) => r >= minRel).map(([id]) => id);
  if (relevant.length === 0) return 0;
  const top = new Set(ranked.slice(0, k));
  return relevant.filter((id) => top.has(id)).length / relevant.length;
}

export function mean(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

export function percentile(xs: number[], p: number): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]!;
}
