import { useEffect, useState } from 'react';
import {
  MODE_LABEL, facetsApi, searchApi,
  type DemoMode, type Facets, type Filters, type SearchResponse,
} from './api';
import { FacetFilters } from './components/FacetFilters';
import { ModeToggle, type View } from './components/ModeToggle';
import { ResultCard } from './components/ResultCard';
import { SearchBar } from './components/SearchBar';
import { loadSimilar, type Similar } from './similar';

// classes literais para o Tailwind detectar no build
const COMPARE_COLS: Record<number, string> = { 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3' };

type Responses =Partial<Record<DemoMode, SearchResponse>>;

export function App() {
  const [q, setQ] = useState('sapato pra academia');
  const [view, setView] = useState<View>('hybrid');
  const [filters, setFilters] = useState<Filters>({});
  const [facets, setFacets] = useState<Facets>();
  const [data, setData] = useState<Responses>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const [showScores, setShowScores] = useState(true);
  const [similar, setSimilar] = useState<Similar>();

  useEffect(() => {
    facetsApi().then(setFacets).catch(() => setError('API indisponível — rode `pnpm api`.'));
  }, []);

  useEffect(() => {
    if (!similar) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSimilar(undefined);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [similar]);

  const rerankAvailable =Object.values(data).some((r) => r?.rerankAvailable);
  const modes: DemoMode[] = view === 'compare' ? (rerankAvailable ? ['text', 'hybrid', 'rerank'] : ['text', 'hybrid']) : [view];

  useEffect(() => {
    if (!q.trim()) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(undefined);
    Promise.all(modes.map(async (m) => [m, await searchApi(q, m, filters, ctrl.signal)] as const))
      .then((pairs) => setData(Object.fromEntries(pairs)))
      .catch((e: Error) => e.name !== 'AbortError' && setError(e.message))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
    // modes deriva de view/rerankAvailable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, view, filters, rerankAvailable]);

  const openSimilar = async (id: string) => setSimilar(await loadSimilar(id));
  // o full-text não interpreta a consulta; mostra a interpretação do primeiro modo que interpreta
  const primary = modes.map((m) => data[m]).find((r) => r?.interpreted);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">SemanticShelf</h1>
        <p className="text-sm text-stone-500">Busca híbrida (vetorial + full-text com RRF) com rerank opcional. Compare os modos com as mesmas consultas.</p>
      </header>

      <SearchBar initial={q} onSearch={setQ} />

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <ModeToggle value={view} onChange={setView} rerankAvailable={rerankAvailable} />
        <label className="flex items-center gap-2 text-sm text-stone-600">
          <input type="checkbox" checked={showScores} onChange={(e) => setShowScores(e.target.checked)} />
          mostrar scores
        </label>
      </div>

      {primary?.interpreted && (primary.interpreted.corrections.length > 0 || primary.interpreted.synonyms.length > 0 || Object.keys(primary.interpreted.filters).length > 0) && (
        <p className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          Entendido como <strong>“{primary.interpreted.text}”</strong>
          {primary.interpreted.corrections.length > 0 && <> · corrigido: {primary.interpreted.corrections.map((c) => `${c.from}→${c.to}`).join(', ')}</>}
          {primary.interpreted.synonyms.length > 0 && <> · sinônimos: {primary.interpreted.synonyms.slice(0, 5).join(', ')}</>}
          {Object.keys(primary.interpreted.filters).length > 0 && <> · filtros: <code>{JSON.stringify(primary.interpreted.filters)}</code></>}
        </p>
      )}
      {error && <p role="alert" className="mt-3 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}

      <div className="mt-5 grid gap-6 md:grid-cols-[200px_1fr]">
        <FacetFilters facets={facets} value={filters} onChange={setFilters} />
        <main className={`grid gap-6 ${COMPARE_COLS[modes.length] ?? ''}`} aria-busy={loading}>
          {modes.map((m) => {
            const r = data[m];
            return (
              <section key={m} className={loading ? 'opacity-60 transition' : ''}>
                {modes.length > 1 && <h2 className="mb-2 font-medium">{MODE_LABEL[m]}</h2>}
                {r && (
                  <p className="mb-2 text-xs text-stone-500">
                    {r.total} resultados · {r.tookMs.toFixed(0)} ms{r.rerankError && <span className="text-rose-700"> · rerank falhou: {r.rerankError}</span>}
                  </p>
                )}
                {r && r.results.length === 0 && (
                  <div className="rounded-lg border border-dashed border-stone-300 p-4 text-sm">
                    <p>Nada encontrado.{r.suggestions.length > 0 && ' Que tal:'}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {r.suggestions.map((s) => (
                        <button key={s.reason + s.q} className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-900 hover:bg-emerald-200"
                          onClick={() => { if (s.reason === 'sem-filtros') setFilters({}); setQ(s.q); }}>
                          {s.reason === 'sem-filtros' ? `“${s.q}” sem filtros` : s.q}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className={`grid gap-3 ${modes.length > 1 ? 'grid-cols-1' : 'sm:grid-cols-2 xl:grid-cols-3'}`}>
                  {r?.results.map((res, i) => (
                    <ResultCard key={res.product.id} result={res} rank={i + 1} showScores={showScores} onSimilar={openSimilar} />
                  ))}
                </div>
              </section>
            );
          })}
        </main>
      </div>

      {similar && (
        <div role="dialog" aria-modal="true" aria-label="Produtos similares" className="fixed inset-0 z-10 flex items-end justify-center bg-black/30 p-4 sm:items-center" onClick={() => setSimilar(undefined)}>
          <div className="max-h-[85vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-stone-50 p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-medium">Veja também — similares a {similar.id}</h2>
              <button onClick={() => setSimilar(undefined)} className="text-sm text-stone-500 hover:underline">fechar</button>
            </div>
            {similar.error && <p role="alert" className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">{similar.error}</p>}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {similar.results.map((r, i) => <ResultCard key={r.product.id} result={r} rank={i + 1} showScores={showScores} />)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
