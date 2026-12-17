import type { SearchResult } from '../api';

const fmt = (v: number | undefined, d = 3) => (v === undefined ? '—' : v.toFixed(d));

/** Scores transparentes: de onde veio cada resultado e com que peso. */
export function ScoreDebug({ result }: { result: SearchResult }) {
  const { scores, matchedBy } = result;
  const rows: [string, string, boolean][] = [
    ['vetor', fmt(scores.vector), matchedBy.includes('vector')],
    ['texto', fmt(scores.text), matchedBy.includes('text')],
  ];
  // similares vêm só do vetor, sem fusão — RRF 0 não informa nada
  if (scores.rrf > 0) rows.push(['RRF', fmt(scores.rrf, 4), true]);
  if (scores.rerank !== undefined) rows.push(['rerank', `${scores.rerank}/3`, true]);
  return (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5 rounded-md bg-stone-100 px-2 py-1.5 font-mono text-[11px] text-stone-600">
      {rows.map(([k, v, active]) => (
        <div key={k} className={`contents ${active ? '' : 'opacity-40'}`}>
          <dt>{k}</dt>
          <dd className="text-right tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
