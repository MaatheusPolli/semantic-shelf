import { mean, percentile, recallAtK, reciprocalRank } from './metrics.js';
import { ndcgAtK } from './ndcg.js';
import type { LabeledQuery } from './queries.js';

export interface RankingSystem {
  name: string;
  run(q: string, k: number): Promise<string[]>;
}

export interface QueryScore {
  q: string;
  kind: LabeledQuery['kind'];
  ndcg10: number;
  rr: number;
  recall20: number;
  ms: number;
}

export interface SystemReport {
  name: string;
  ndcg10: number;
  mrr: number;
  recall20: number;
  p50Ms: number;
  p95Ms: number;
  byKind: Record<string, number>;
  queries: QueryScore[];
}

export async function evaluate(
  system: RankingSystem,
  labeled: LabeledQuery[],
  now: () => number = () => performance.now(),
): Promise<SystemReport> {
  const queries: QueryScore[] = [];
  for (const lq of labeled) {
    const judgments = new Map(Object.entries(lq.judgments));
    const t0 = now();
    const ranked = await system.run(lq.q, 20);
    const ms = now() - t0;
    queries.push({
      q: lq.q,
      kind: lq.kind,
      ndcg10: ndcgAtK(ranked, judgments, 10),
      rr: reciprocalRank(ranked, judgments),
      recall20: recallAtK(ranked, judgments, 20),
      ms,
    });
  }
  const kinds = [...new Set(queries.map((q) => q.kind))];
  return {
    name: system.name,
    ndcg10: mean(queries.map((q) => q.ndcg10)),
    mrr: mean(queries.map((q) => q.rr)),
    recall20: mean(queries.map((q) => q.recall20)),
    p50Ms: percentile(queries.map((q) => q.ms), 50),
    p95Ms: percentile(queries.map((q) => q.ms), 95),
    byKind: Object.fromEntries(kinds.map((k) => [k, mean(queries.filter((q) => q.kind === k).map((q) => q.ndcg10))])),
    queries,
  };
}

const f = (x: number) => x.toFixed(3);

export function renderMarkdown(reports: SystemReport[], meta: Record<string, string>): string {
  const kinds = [...new Set(reports.flatMap((r) => Object.keys(r.byKind)))];
  const lines = [
    '# SemanticShelf — Avaliação comparativa',
    '',
    ...Object.entries(meta).map(([k, v]) => `- **${k}**: ${v}`),
    '',
    '## Resumo',
    '',
    '| Sistema | NDCG@10 | MRR | Recall@20 | p50 (ms) | p95 (ms) |',
    '|---|---|---|---|---|---|',
    ...reports.map((r) => `| ${r.name} | ${f(r.ndcg10)} | ${f(r.mrr)} | ${f(r.recall20)} | ${r.p50Ms.toFixed(1)} | ${r.p95Ms.toFixed(1)} |`),
    '',
    '## NDCG@10 por tipo de consulta',
    '',
    `| Sistema | ${kinds.join(' | ')} |`,
    `|---|${kinds.map(() => '---').join('|')}|`,
    ...reports.map((r) => `| ${r.name} | ${kinds.map((k) => f(r.byKind[k] ?? 0)).join(' | ')} |`),
    '',
    '## NDCG@10 por consulta',
    '',
    `| Consulta | Tipo | ${reports.map((r) => r.name).join(' | ')} |`,
    `|---|---|${reports.map(() => '---').join('|')}|`,
    ...reports[0]!.queries.map((q, i) =>
      `| ${q.q} | ${q.kind} | ${reports.map((r) => f(r.queries[i]!.ndcg10)).join(' | ')} |`),
    '',
  ];
  return lines.join('\n');
}
