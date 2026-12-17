export interface SearchFilters {
  minPrice?: number;
  maxPrice?: number;
  brands?: string[];
  categories?: string[];
  inStock?: boolean;
}

export type SearchMode = 'text' | 'vector' | 'hybrid';

export interface SearchQuery {
  q: string;
  filters?: SearchFilters;
  mode?: SearchMode;
  page?: number;
  pageSize?: number;
  rerank?: boolean;
  /** false = consulta literal, sem spellcheck/sinônimos/filtros implícitos (baseline). */
  understand?: boolean;
}

/** Predicado equivalente ao WHERE do pré-filtro SQL — usado pelo índice em memória. */
export function matchesFilters(
  p: { price: number; brand: string; category: string; inStock: boolean },
  f: SearchFilters = {},
): boolean {
  if (f.minPrice !== undefined && p.price < f.minPrice) return false;
  if (f.maxPrice !== undefined && p.price > f.maxPrice) return false;
  if (f.brands?.length && !f.brands.some((b) => b.toLowerCase() === p.brand.toLowerCase())) return false;
  if (f.categories?.length && !f.categories.some((c) => c.toLowerCase() === p.category.toLowerCase())) return false;
  if (f.inStock !== undefined && p.inStock !== f.inStock) return false;
  return true;
}
