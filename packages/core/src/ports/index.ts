import type { Product } from '../domain/product.js';
import type { SearchFilters } from '../domain/query.js';

export interface ScoredHit {
  id: string;
  score: number;
}

/**
 * Índice de busca. Contrato: os filtros são aplicados ANTES do ranking (pré-filtro),
 * de modo que os k resultados devolvidos sempre satisfazem os filtros.
 */
export interface SearchIndex {
  vectorSearch(model: string, vector: number[], filters: SearchFilters, k: number): Promise<ScoredHit[]>;
  textSearch(q: string, filters: SearchFilters, k: number): Promise<ScoredHit[]>;
  getProducts(ids: string[]): Promise<Map<string, Product>>;
  getEmbedding(model: string, id: string): Promise<number[] | undefined>;
}
