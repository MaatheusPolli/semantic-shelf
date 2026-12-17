import { describe, expect, it } from 'vitest';
import {
  HashingEmbeddingProvider,
  MemoryProductStore,
  MemorySearchIndex,
  buildUnderstanding,
  evaluate,
  fulltextBaseline,
  generateCatalog,
  ingest,
  labelCatalog,
  renderMarkdown,
  search,
} from '../../packages/core/src/index.js';

/**
 * Regressão de qualidade na CI: embeddings de fixture (hashing, determinístico),
 * catálogo com seed fixa. Falha se o NDCG@10 da híbrida cair ou deixar de superar o baseline.
 */
describe('regressão de qualidade (eval com fixture)', () => {
  it('híbrida ≥ limiar e > baseline full-text', async () => {
    const catalog = generateCatalog(5000, 42);
    const labeled = labelCatalog(catalog);
    const embeddings = new HashingEmbeddingProvider(1024);
    const store = new MemoryProductStore();
    await ingest(catalog, embeddings, store);
    const index = new MemorySearchIndex(store);
    const understanding = buildUnderstanding(
      catalog.map((p) => `${p.name} ${p.category} ${p.subcategory ?? ''} ${p.description}`),
      catalog.map((p) => p.brand),
    );

    const baseline = await evaluate(fulltextBaseline(index), labeled);
    const hybrid = await evaluate(
      {
        name: 'híbrida',
        run: async (q, k) =>
          (await search({ index, embeddings, understanding }, { q, pageSize: k })).results.map((r) => r.product.id),
      },
      labeled,
    );

    expect(labeled.every((l) => Object.keys(l.judgments).length > 0)).toBe(true);
    expect(hybrid.ndcg10).toBeGreaterThanOrEqual(0.7);
    expect(hybrid.ndcg10).toBeGreaterThan(baseline.ndcg10);
    expect(renderMarkdown([baseline, hybrid], { x: 'y' })).toContain('| híbrida |');
  }, 120_000);
});
