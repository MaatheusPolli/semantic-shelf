import { beforeAll, describe, expect, it } from 'vitest';
import {
  HashingEmbeddingProvider,
  MemoryProductStore,
  MemorySearchIndex,
  generateCatalog,
  ingest,
  suggestAlternatives,
} from '../../packages/core/src/index.js';

const embeddings = new HashingEmbeddingProvider(256);
let index: MemorySearchIndex;

beforeAll(async () => {
  const store = new MemoryProductStore();
  await ingest(generateCatalog(400), embeddings, store);
  index = new MemorySearchIndex(store);
});

describe('suggestAlternatives (RF08)', () => {
  it('sugere remover filtros que zeraram a busca', async () => {
    const s = await suggestAlternatives(index, embeddings, 'notebook', { maxPrice: 1 });
    expect(s[0]).toEqual({ q: 'notebook', reason: 'sem-filtros', filters: {} });
  });

  it('sugere subcategorias próximas, sem repetir e respeitando o máximo', async () => {
    const s = await suggestAlternatives(index, embeddings, 'notebuk gamer', {}, 3);
    expect(s.length).toBeLessThanOrEqual(3);
    expect(s.every((x) => x.reason === 'categoria-proxima')).toBe(true);
    expect(new Set(s.map((x) => x.q)).size).toBe(s.length);
    expect(s.map((x) => x.q)).toContain('notebook');
  });

  it('sem filtros não sugere "sem-filtros"', async () => {
    const s = await suggestAlternatives(index, embeddings, 'xyzzy', {});
    expect(s.some((x) => x.reason === 'sem-filtros')).toBe(false);
  });
});
