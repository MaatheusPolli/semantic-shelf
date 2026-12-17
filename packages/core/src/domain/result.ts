import type { Product } from './product.js';

export interface SearchResult {
  product: Product;
  scores: { vector?: number; text?: number; rrf: number; rerank?: number };
  matchedBy: Array<'vector' | 'text'>;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  page: number;
  pageSize: number;
  tookMs: number;
}
