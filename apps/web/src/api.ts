// Tipos espelhados da resposta da API (apps/api) — o front não importa o core.
export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  subcategory?: string;
  price: number;
  inStock: boolean;
  attributes: Record<string, string | number>;
  description: string;
}

export interface SearchResult {
  product: Product;
  scores: { vector?: number; text?: number; rrf: number; rerank?: number };
  matchedBy: Array<'vector' | 'text'>;
}

export interface Filters {
  minPrice?: number;
  maxPrice?: number;
  brands?: string[];
  categories?: string[];
  inStock?: boolean;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  tookMs: number;
  rerankAvailable: boolean;
  rerankError?: string;
  interpreted?: {
    text: string;
    filters: Filters;
    corrections: { from: string; to: string }[];
    synonyms: string[];
  };
  suggestions: { q: string; reason: 'sem-filtros' | 'categoria-proxima'; filters?: Filters }[];
}

export interface Facets {
  brands: string[];
  categories: string[];
  price: { min: number; max: number };
}

/** Os três modos comparados na demo. */
export type DemoMode = 'text' | 'hybrid' | 'rerank';

export const MODE_LABEL: Record<DemoMode, string> = {
  text: 'Full-text (tradicional)',
  hybrid: 'Híbrida',
  rerank: 'Híbrida + rerank',
};

export async function searchApi(q: string, mode: DemoMode, filters: Filters, signal?: AbortSignal): Promise<SearchResponse> {
  const p = new URLSearchParams({ q, mode: mode === 'text' ? 'text' : 'hybrid', pageSize: '12' });
  if (mode === 'rerank') p.set('rerank', 'true');
  // full-text = baseline tradicional: consulta literal, como no report/eval.md
  if (mode === 'text') p.set('understand', 'false');
  if (filters.minPrice !== undefined) p.set('minPrice', String(filters.minPrice));
  if (filters.maxPrice !== undefined) p.set('maxPrice', String(filters.maxPrice));
  if (filters.brands?.length) p.set('brands', filters.brands.join(','));
  if (filters.categories?.length) p.set('categories', filters.categories.join(','));
  if (filters.inStock) p.set('inStock', 'true');
  const res = await fetch(`/api/buscar?${p}`, { signal });
  if (!res.ok) throw new Error(`Erro ${res.status}`);
  return res.json();
}

export async function similarApi(id: string): Promise<SearchResult[]> {
  const res = await fetch(`/api/produtos/${encodeURIComponent(id)}/similares?k=6`);
  if (!res.ok) throw new Error(`Erro ${res.status}`);
  return (await res.json()).results;
}

export async function facetsApi(): Promise<Facets> {
  const res = await fetch('/api/facets');
  if (!res.ok) throw new Error(`Erro ${res.status}`);
  return res.json();
}

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
