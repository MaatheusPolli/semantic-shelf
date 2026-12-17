import type { EnrichedProduct } from '../ingest/enrich.js';
import type { IngestRun, ProductStore } from '../ports/product-store.js';

/** Store em memória — testes unitários e demos sem banco. */
export class MemoryProductStore implements ProductStore {
  readonly products = new Map<string, EnrichedProduct>();
  readonly embeddings = new Map<string, Map<string, { hash: string; vector: number[] }>>();
  readonly runs: IngestRun[] = [];

  async embeddingHashes(model: string, ids: string[]): Promise<Map<string, string>> {
    const byModel = this.embeddings.get(model);
    const out = new Map<string, string>();
    for (const id of ids) {
      const e = byModel?.get(id);
      if (e) out.set(id, e.hash);
    }
    return out;
  }

  async upsertProducts(items: EnrichedProduct[]): Promise<void> {
    for (const it of items) this.products.set(it.product.id, it);
  }

  async upsertEmbeddings(model: string, rows: { id: string; hash: string; vector: number[] }[]): Promise<void> {
    let byModel = this.embeddings.get(model);
    if (!byModel) this.embeddings.set(model, (byModel = new Map()));
    for (const r of rows) byModel.set(r.id, { hash: r.hash, vector: r.vector });
  }

  async recordRun(run: IngestRun): Promise<void> {
    this.runs.push(run);
  }
}
