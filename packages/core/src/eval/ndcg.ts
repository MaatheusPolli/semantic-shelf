/** DCG com ganho exponencial: Σ (2^rel − 1) / log2(i + 2), i começando em 0. */
export function dcg(gains: number[], k: number): number {
  let s = 0;
  for (let i = 0; i < Math.min(k, gains.length); i++) s += (2 ** gains[i]! - 1) / Math.log2(i + 2);
  return s;
}

/**
 * NDCG@k. `ranked` = ids na ordem retornada; `judgments` = relevância graduada (0–3).
 * O ideal é calculado sobre TODOS os julgamentos, não só sobre os retornados.
 */
export function ndcgAtK(ranked: string[], judgments: Map<string, number>, k = 10): number {
  const ideal = dcg([...judgments.values()].sort((a, b) => b - a), k);
  if (ideal === 0) return 0;
  return dcg(ranked.map((id) => judgments.get(id) ?? 0), k) / ideal;
}
