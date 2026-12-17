import type pg from 'pg';
import type { Product } from '../domain/product.js';
import type { SearchFilters } from '../domain/query.js';
import type { ScoredHit, SearchIndex } from '../ports/index.js';
import { toPgVector } from './pg-store.js';

/**
 * Monta o WHERE do pré-filtro. Os filtros entram na MESMA consulta da ANN/full-text,
 * nunca como pós-filtro sobre o top-k (o que perderia resultados válidos).
 */
export function buildFilterSql(f: SearchFilters, startIndex: number, alias = 'p'): { sql: string; params: unknown[] } {
  const clauses: string[] = [];
  const params: unknown[] = [];
  const next = (v: unknown) => {
    params.push(v);
    return `$${startIndex + params.length - 1}`;
  };
  if (f.minPrice !== undefined) clauses.push(`${alias}.price >= ${next(f.minPrice)}`);
  if (f.maxPrice !== undefined) clauses.push(`${alias}.price <= ${next(f.maxPrice)}`);
  if (f.brands?.length) clauses.push(`lower(${alias}.brand) = ANY(${next(f.brands.map((b) => b.toLowerCase()))})`);
  if (f.categories?.length) clauses.push(`lower(${alias}.category) = ANY(${next(f.categories.map((c) => c.toLowerCase()))})`);
  if (f.inStock !== undefined) clauses.push(`${alias}.in_stock = ${next(f.inStock)}`);
  return { sql: clauses.length ? clauses.join(' AND ') : 'TRUE', params };
}

interface ProductRow {
  id: string; name: string; brand: string; category: string; subcategory: string | null;
  price: string; in_stock: boolean; attributes: Record<string, string | number>; description: string;
}

export class PgSearchIndex implements SearchIndex {
  constructor(private readonly pool: pg.Pool, private readonly efSearch = 100) {}

  async vectorSearch(model: string, vector: number[], filters: SearchFilters, k: number): Promise<ScoredHit[]> {
    const f = buildFilterSql(filters, 4);
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // iterative scan (pgvector ≥ 0.8) garante k resultados mesmo com filtros seletivos
      await client.query(`SET LOCAL hnsw.ef_search = ${Number(this.efSearch)}`);
      await client.query(`SET LOCAL hnsw.iterative_scan = relaxed_order`).catch(() => undefined);
      const { rows } = await client.query<{ id: string; score: number }>(
        `SELECT p.id, 1 - (e.embedding <=> $1::vector) AS score
           FROM product_embeddings e JOIN products p ON p.id = e.product_id
          WHERE e.model = $2 AND ${f.sql}
          ORDER BY e.embedding <=> $1::vector
          LIMIT $3`,
        [toPgVector(vector), model, k, ...f.params],
      );
      await client.query('COMMIT');
      return rows.map((r) => ({ id: r.id, score: Number(r.score) }));
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async textSearch(q: string, filters: SearchFilters, k: number): Promise<ScoredHit[]> {
    const f = buildFilterSql(filters, 3);
    const { rows } = await this.pool.query<{ id: string; score: number }>(
      `WITH query AS (
         SELECT websearch_to_tsquery('portuguese', immutable_unaccent($1)) AS strict,
                to_tsquery('portuguese', NULLIF(array_to_string(
                  tsvector_to_array(to_tsvector('portuguese', immutable_unaccent($1))), ' | '), '')) AS loose
       )
       SELECT p.id, ts_rank_cd(p.tsv, query.loose, 32) + CASE WHEN p.tsv @@ query.strict THEN 1 ELSE 0 END AS score
         FROM products p, query
        WHERE p.tsv @@ query.loose AND ${f.sql}
        ORDER BY score DESC
        LIMIT $2`,
      [q, k, ...f.params],
    );
    return rows.map((r) => ({ id: r.id, score: Number(r.score) }));
  }

  async getProducts(ids: string[]): Promise<Map<string, Product>> {
    const { rows } = await this.pool.query<ProductRow>('SELECT * FROM products WHERE id = ANY($1)', [ids]);
    return new Map(
      rows.map((r) => [
        r.id,
        {
          id: r.id, name: r.name, brand: r.brand, category: r.category,
          ...(r.subcategory ? { subcategory: r.subcategory } : {}),
          price: Number(r.price), inStock: r.in_stock, attributes: r.attributes, description: r.description,
        },
      ]),
    );
  }

  async getEmbedding(model: string, id: string): Promise<number[] | undefined> {
    const { rows } = await this.pool.query<{ embedding: string }>(
      'SELECT embedding::text FROM product_embeddings WHERE model = $1 AND product_id = $2',
      [model, id],
    );
    return rows[0] ? (JSON.parse(rows[0].embedding) as number[]) : undefined;
  }
}
