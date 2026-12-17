import type { EnrichedProduct } from '../ingest/enrich.js';

export interface IngestRun {
  model: string;
  productsSeen: number;
  embedded: number;
  tokens: number;
  costUsd: number;
}

/** Persistência do catálogo indexado (Postgres em produção, memória nos testes). */
export interface ProductStore {
  /** Hash atual de embedding por produto para o modelo informado. */
  embeddingHashes(model: string, ids: string[]): Promise<Map<string, string>>;
  upsertProducts(items: EnrichedProduct[]): Promise<void>;
  upsertEmbeddings(model: string, rows: { id: string; hash: string; vector: number[] }[]): Promise<void>;
  recordRun(run: IngestRun): Promise<void>;
}
