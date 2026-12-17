import type pg from 'pg';
import type { EnrichedProduct } from '../ingest/enrich.js';
import type { IngestRun, ProductStore } from '../ports/product-store.js';

export const toPgVector = (v: number[]): string => `[${v.join(',')}]`;

export class PgProductStore implements ProductStore {
  constructor(private readonly pool: pg.Pool) {}

  async embeddingHashes(model: string, ids: string[]): Promise<Map<string, string>> {
    const { rows } = await this.pool.query<{ product_id: string; recipe_hash: string }>(
      'SELECT product_id, recipe_hash FROM product_embeddings WHERE model = $1 AND product_id = ANY($2)',
      [model, ids],
    );
    return new Map(rows.map((r) => [r.product_id, r.recipe_hash]));
  }

  async upsertProducts(items: EnrichedProduct[]): Promise<void> {
    if (items.length === 0) return;
    const json = JSON.stringify(
      items.map(({ product: p, searchText, hash }) => ({ ...p, searchText, hash })),
    );
    await this.pool.query(
      `INSERT INTO products (id, name, brand, category, subcategory, price, in_stock, attributes, description, search_text, recipe_hash, updated_at)
       SELECT x.id, x.name, x.brand, x.category, x.subcategory, x.price, x."inStock", x.attributes, x.description, x."searchText", x.hash, now()
       FROM jsonb_to_recordset($1::jsonb) AS x(id text, name text, brand text, category text, subcategory text,
            price numeric, "inStock" boolean, attributes jsonb, description text, "searchText" text, hash text)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name, brand = EXCLUDED.brand, category = EXCLUDED.category,
         subcategory = EXCLUDED.subcategory, price = EXCLUDED.price, in_stock = EXCLUDED.in_stock,
         attributes = EXCLUDED.attributes, description = EXCLUDED.description,
         search_text = EXCLUDED.search_text, recipe_hash = EXCLUDED.recipe_hash, updated_at = now()
       WHERE products.recipe_hash IS DISTINCT FROM EXCLUDED.recipe_hash
          OR products.price <> EXCLUDED.price OR products.in_stock <> EXCLUDED.in_stock`,
      [json],
    );
  }

  async upsertEmbeddings(model: string, rows: { id: string; hash: string; vector: number[] }[]): Promise<void> {
    for (const r of rows) {
      await this.pool.query(
        `INSERT INTO product_embeddings (product_id, model, recipe_hash, embedding)
         VALUES ($1, $2, $3, $4::vector)
         ON CONFLICT (product_id, model) DO UPDATE
           SET recipe_hash = EXCLUDED.recipe_hash, embedding = EXCLUDED.embedding, created_at = now()`,
        [r.id, model, r.hash, toPgVector(r.vector)],
      );
    }
  }

  async recordRun(run: IngestRun): Promise<void> {
    await this.pool.query(
      `INSERT INTO ingest_runs (model, products_seen, embedded, tokens, cost_usd, finished_at)
       VALUES ($1, $2, $3, $4, $5, now())`,
      [run.model, run.productsSeen, run.embedded, run.tokens, run.costUsd],
    );
  }
}
