import type { Facets, Filters } from '../api';

function toggle(list: string[] | undefined, v: string): string[] {
  const s = new Set(list);
  if (s.has(v)) s.delete(v);
  else s.add(v);
  return [...s];
}

export function FacetFilters({ facets, value, onChange }: {
  facets: Facets | undefined;
  value: Filters;
  onChange: (f: Filters) => void;
}) {
  if (!facets) return null;
  const num = (s: string) => (s === '' ? undefined : Number(s));
  return (
    <aside className="flex flex-col gap-5 text-sm">
      <fieldset>
        <legend className="mb-1.5 font-medium">Preço (R$)</legend>
        <div className="flex gap-2">
          <input type="number" min={0} placeholder="mín" aria-label="Preço mínimo" value={value.minPrice ?? ''}
            onChange={(e) => onChange({ ...value, minPrice: num(e.target.value) })}
            className="w-full rounded border border-stone-300 bg-white px-2 py-1" />
          <input type="number" min={0} placeholder="máx" aria-label="Preço máximo" value={value.maxPrice ?? ''}
            onChange={(e) => onChange({ ...value, maxPrice: num(e.target.value) })}
            className="w-full rounded border border-stone-300 bg-white px-2 py-1" />
        </div>
      </fieldset>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={value.inStock ?? false} onChange={(e) => onChange({ ...value, inStock: e.target.checked || undefined })} />
        Só em estoque
      </label>
      <fieldset>
        <legend className="mb-1.5 font-medium">Categoria</legend>
        {facets.categories.map((c) => (
          <label key={c} className="flex items-center gap-2 py-0.5">
            <input type="checkbox" checked={value.categories?.includes(c) ?? false}
              onChange={() => onChange({ ...value, categories: toggle(value.categories, c) })} />
            {c}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 font-medium">Marca</legend>
        <div className="max-h-56 overflow-y-auto pr-1">
          {facets.brands.map((b) => (
            <label key={b} className="flex items-center gap-2 py-0.5">
              <input type="checkbox" checked={value.brands?.includes(b) ?? false}
                onChange={() => onChange({ ...value, brands: toggle(value.brands, b) })} />
              {b}
            </label>
          ))}
        </div>
      </fieldset>
      <button onClick={() => onChange({})} className="self-start text-xs text-stone-500 hover:underline">limpar filtros</button>
    </aside>
  );
}
