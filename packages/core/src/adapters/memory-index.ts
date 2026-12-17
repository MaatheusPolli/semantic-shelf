import type { Product } from '../domain/product.js';
import { matchesFilters, type SearchFilters } from '../domain/query.js';
import type { ScoredHit, SearchIndex } from '../ports/index.js';
import { Bm25 } from '../search/text-search.js';
import { cosine } from '../search/vector-search.js';
import type { MemoryProductStore } from './memory-store.js';

/** Índice em memória (busca exata + BM25) sobre um MemoryProductStore. */
export class MemorySearchIndex implements SearchIndex {
  private bm25 = new Bm25();
  private indexed = new Map<string, string>();

  constructor(private readonly store: MemoryProductStore) {}

  private sync(): void {
    for (const [id, e] of this.store.products) {
      if (this.indexed.get(id) !== e.hash) {
        this.bm25.add(id, e.searchText);
        this.indexed.set(id, e.hash);
      }
    }
  }

  private candidates(filters: SearchFilters): Product[] {
    const out: Product[] = [];
    for (const e of this.store.products.values()) if (matchesFilters(e.product, filters)) out.push(e.product);
    return out;
  }

  async vectorSearch(model: string, vector: number[], filters: SearchFilters, k: number): Promise<ScoredHit[]> {
    const byModel = this.store.embeddings.get(model);
    if (!byModel) return [];
    return this.candidates(filters)
      .flatMap((p) => {
        const e = byModel.get(p.id);
        return e ? [{ id: p.id, score: cosine(vector, e.vector) }] : [];
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }

  async textSearch(q: string, filters: SearchFilters, k: number): Promise<ScoredHit[]> {
    this.sync();
    return this.candidates(filters)
      .map((p) => ({ id: p.id, score: this.bm25.score(q, p.id) }))
      .filter((h) => h.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }

  async getProducts(ids: string[]): Promise<Map<string, Product>> {
    const out = new Map<string, Product>();
    for (const id of ids) {
      const e = this.store.products.get(id);
      if (e) out.set(id, e.product);
    }
    return out;
  }

  async getEmbedding(model: string, id: string): Promise<number[] | undefined> {
    return this.store.embeddings.get(model)?.get(id)?.vector;
  }
}
