import { readFileSync } from 'node:fs';
import pg from 'pg';
import {
  ClaudeReranker,
  HashingEmbeddingProvider,
  MemoryProductStore,
  MemorySearchIndex,
  PgSearchIndex,
  VoyageEmbeddingProvider,
  buildUnderstanding,
  catalogFormat,
  ingest,
  parseCatalog,
  type EmbeddingProvider,
  type Product,
  type SearchDeps,
} from '../../../packages/core/src/index.js';

export interface Facets {
  brands: string[];
  categories: string[];
  price: { min: number; max: number };
}

export interface AppContext {
  deps: SearchDeps;
  facets: Facets;
  backend: 'postgres' | 'memory';
  close(): Promise<void>;
}

export function facetsOf(catalog: Product[]): Facets {
  const prices = catalog.map((p) => p.price);
  return {
    brands: [...new Set(catalog.map((p) => p.brand))].sort(),
    categories: [...new Set(catalog.map((p) => p.category))].sort(),
    price: { min: Math.floor(Math.min(...prices)), max: Math.ceil(Math.max(...prices)) },
  };
}

/**
 * Monta as dependências a partir do ambiente:
 * DATABASE_URL → Postgres (catálogo já ingerido); senão, índice em memória sobre o JSON.
 * VOYAGE_API_KEY → Voyage; senão, embedding de fixture. ANTHROPIC_API_KEY → rerank disponível.
 */
export async function createContext(env = process.env): Promise<AppContext> {
  const catalogFile = env.CATALOG_FILE ?? 'data/catalogo/produtos.json';
  const catalog = parseCatalog(readFileSync(catalogFile, 'utf8'), catalogFormat(catalogFile));
  const embeddings: EmbeddingProvider = env.VOYAGE_API_KEY
    ? new VoyageEmbeddingProvider(env.VOYAGE_API_KEY)
    : new HashingEmbeddingProvider(1024);
  const understanding = buildUnderstanding(
    catalog.map((p) => `${p.name} ${p.category} ${p.subcategory ?? ''} ${p.description}`),
    catalog.map((p) => p.brand),
  );
  const reranker = env.ANTHROPIC_API_KEY ? new ClaudeReranker() : undefined;
  const base = { embeddings, understanding, ...(reranker ? { reranker } : {}) };

  if (env.DATABASE_URL) {
    const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
    return {
      deps: { ...base, index: new PgSearchIndex(pool) },
      facets: facetsOf(catalog),
      backend: 'postgres',
      close: () => pool.end(),
    };
  }

  const store = new MemoryProductStore();
  await ingest(catalog, embeddings, store);
  return {
    deps: { ...base, index: new MemorySearchIndex(store) },
    facets: facetsOf(catalog),
    backend: 'memory',
    close: async () => undefined,
  };
}
