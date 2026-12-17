import { useState, type FormEvent } from 'react';

const EXAMPLES = ['sapato pra academia', 'notebook barato pra faculdade', 'notbook dell', 'air fryer até 300 reais', 'tenis nike 42'];

export function SearchBar({ initial, onSearch }: { initial: string; onSearch: (q: string) => void }) {
  const [q, setQ] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(q);
  };
  return (
    <div>
      <form onSubmit={submit} className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Busque como um cliente: “tênis de corrida leve azul”"
          aria-label="Buscar produtos"
          className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-4 py-3 text-base shadow-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
        />
        <button className="rounded-lg bg-emerald-700 px-5 py-3 font-medium text-white hover:bg-emerald-800">Buscar</button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2 text-sm">
        <span className="text-stone-500">Experimente:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => {
              setQ(ex);
              onSearch(ex);
            }}
            className="rounded-full bg-stone-200/70 px-2.5 py-0.5 text-stone-700 hover:bg-stone-300"
          >
            {ex}
          </button>
        ))}
      </div>
    </div>
  );
}
