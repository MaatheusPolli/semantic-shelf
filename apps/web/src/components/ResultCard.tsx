import { brl, type SearchResult } from '../api';
import { ScoreDebug } from './ScoreDebug';

export function ResultCard({ result, rank, showScores, onSimilar }: {
  result: SearchResult;
  rank: number;
  showScores: boolean;
  onSimilar?: (id: string) => void;
}) {
  const p = result.product;
  return (
    <article className="flex flex-col gap-2 rounded-lg border border-stone-200 bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2 text-xs text-stone-500">
        <span>#{rank} · {p.subcategory ?? p.category}</span>
        <span className={p.inStock ? 'text-emerald-700' : 'text-rose-700'}>{p.inStock ? 'em estoque' : 'esgotado'}</span>
      </div>
      <h3 className="text-sm leading-snug font-medium">{p.name}</h3>
      <p className="line-clamp-2 text-xs text-stone-500">{p.description}</p>
      <div className="mt-auto flex items-center justify-between">
        <span className="font-semibold tabular-nums">{brl(p.price)}</span>
        {onSimilar && (
          <button onClick={() => onSimilar(p.id)} className="text-xs text-emerald-700 hover:underline">
            ver similares
          </button>
        )}
      </div>
      {showScores && <ScoreDebug result={result} />}
    </article>
  );
}
