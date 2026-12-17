import type { Product } from '../domain/product.js';

export interface RerankScore {
  id: string;
  /** Relevância 0–3 (mesma escala do conjunto rotulado). */
  score: number;
}

export interface Reranker {
  readonly name: string;
  rerank(query: string, products: Product[]): Promise<RerankScore[]>;
}
