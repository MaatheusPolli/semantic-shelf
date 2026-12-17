import { MODE_LABEL, type DemoMode } from '../api';

export type View = DemoMode | 'compare';

export function ModeToggle({ value, onChange, rerankAvailable }: {
  value: View;
  onChange: (v: View) => void;
  rerankAvailable: boolean;
}) {
  const options: { v: View; label: string; disabled?: boolean; title?: string }[] = [
    { v: 'text', label: MODE_LABEL.text },
    { v: 'hybrid', label: MODE_LABEL.hybrid },
    { v: 'rerank', label: MODE_LABEL.rerank, disabled: !rerankAvailable, title: rerankAvailable ? undefined : 'Defina ANTHROPIC_API_KEY na API' },
    { v: 'compare', label: 'Comparar lado a lado' },
  ];
  return (
    <div role="radiogroup" aria-label="Modo de busca" className="inline-flex flex-wrap rounded-lg border border-stone-300 bg-white p-1 text-sm">
      {options.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={value === o.v}
          disabled={o.disabled}
          title={o.title}
          onClick={() => onChange(o.v)}
          className={`rounded-md px-3 py-1.5 transition ${
            value === o.v ? 'bg-emerald-700 text-white' : 'text-stone-700 hover:bg-stone-100'
          } disabled:cursor-not-allowed disabled:opacity-40`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
