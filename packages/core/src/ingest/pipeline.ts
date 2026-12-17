import type { Product } from '../domain/product.js';
import type { EmbeddingProvider } from '../ports/embedding.js';
import type { IngestRun, ProductStore } from '../ports/product-store.js';
import { embedInBatches } from './embed-batch.js';
import { enrich } from './enrich.js';

/**
 * Ingestão incremental: só reembeda produtos cujo hash (texto + versão da receita)
 * difere do embedding já gravado para o modelo atual.
 */
export async function ingest(
  products: Product[],
  provider: EmbeddingProvider,
  store: ProductStore,
): Promise<IngestRun> {
  const enriched = products.map(enrich);
  await store.upsertProducts(enriched);

  const current = await store.embeddingHashes(provider.model, enriched.map((e) => e.product.id));
  const stale = enriched.filter((e) => current.get(e.product.id) !== e.hash);

  const { vectors, tokens, costUsd } = await embedInBatches(provider, stale.map((e) => e.searchText));
  await store.upsertEmbeddings(
    provider.model,
    stale.map((e, i) => ({ id: e.product.id, hash: e.hash, vector: vectors[i]! })),
  );

  const run: IngestRun = {
    model: provider.model,
    productsSeen: products.length,
    embedded: stale.length,
    tokens,
    costUsd,
  };
  await store.recordRun(run);
  return run;
}
