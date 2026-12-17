import { describe, expect, it, vi } from 'vitest';
import {
  HashingEmbeddingProvider,
  MemoryProductStore,
  VoyageEmbeddingProvider,
  embedInBatches,
  generateCatalog,
  ingest,
  type EmbeddingProvider,
} from '../../packages/core/src/index.js';

describe('embedInBatches', () => {
  it('divide em lotes, preserva a ordem e calcula custo', async () => {
    const calls: number[] = [];
    const provider: EmbeddingProvider = {
      model: 'fake', dimensions: 1, costPerMTokens: 2, maxBatchSize: 3,
      embed: async (texts) => {
        calls.push(texts.length);
        return { vectors: texts.map((t) => [Number(t)]), tokens: texts.length * 10 };
      },
    };
    const res = await embedInBatches(provider, ['1', '2', '3', '4', '5', '6', '7']);
    expect(calls).toEqual([3, 3, 1]);
    expect(res.vectors.map((v) => v[0])).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(res.tokens).toBe(70);
    expect(res.costUsd).toBeCloseTo(70 * 2 / 1e6);
  });

  it('falha se o provider devolver quantidade errada de vetores', async () => {
    const provider: EmbeddingProvider = {
      model: 'bad', dimensions: 1, costPerMTokens: 0, maxBatchSize: 10,
      embed: async () => ({ vectors: [], tokens: 0 }),
    };
    await expect(embedInBatches(provider, ['a'])).rejects.toThrow(/0 vetores/);
  });
});

describe('ingest (incremental)', () => {
  it('reembeda só o que mudou', async () => {
    const provider = new HashingEmbeddingProvider(64);
    const spy = vi.spyOn(provider, 'embed');
    const store = new MemoryProductStore();
    const catalog = generateCatalog(1000);

    const first = await ingest(catalog, provider, store);
    expect(first.embedded).toBe(1000);

    const changed = catalog.map((p, i) => (i < 100 ? { ...p, description: `${p.description} Novo.` } : p));
    const second = await ingest(changed, provider, store);
    expect(second.embedded).toBe(100);
    expect(second.productsSeen).toBe(1000);

    const third = await ingest(changed, provider, store);
    expect(third.embedded).toBe(0);
    expect(store.runs).toHaveLength(3);
    expect(spy.mock.calls.flatMap(([texts]) => texts)).toHaveLength(1100);
  });

  it('trocar de modelo reembeda tudo (versionado por modelo)', async () => {
    const store = new MemoryProductStore();
    const catalog = generateCatalog(20);
    await ingest(catalog, new HashingEmbeddingProvider(32), store);
    const run = await ingest(catalog, new HashingEmbeddingProvider(64), store);
    expect(run.embedded).toBe(20);
  });
});

describe('HashingEmbeddingProvider', () => {
  it('gera vetores normalizados e ignora acentos', async () => {
    const p = new HashingEmbeddingProvider(128);
    const { vectors } = await p.embed(['Tênis azul', 'tenis AZUL']);
    expect(Math.hypot(...vectors[0]!)).toBeCloseTo(1);
    expect(vectors[0]).toEqual(vectors[1]);
  });
});

describe('VoyageEmbeddingProvider', () => {
  it('ordena por index e soma tokens', async () => {
    const fetchFn = vi.fn(async () =>
      new Response(JSON.stringify({
        data: [{ index: 1, embedding: [2] }, { index: 0, embedding: [1] }],
        usage: { total_tokens: 7 },
      })),
    );
    const p = new VoyageEmbeddingProvider('k', 'voyage-3', fetchFn as unknown as typeof fetch);
    const res = await p.embed(['a', 'b'], 'query');
    expect(res).toEqual({ vectors: [[1], [2]], tokens: 7 });
    const body = JSON.parse((fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.input_type).toBe('query');
  });

  it('propaga erro HTTP', async () => {
    const fetchFn = async () => new Response('nope', { status: 429 });
    const p = new VoyageEmbeddingProvider('k', 'voyage-3', fetchFn as typeof fetch);
    await expect(p.embed(['a'], 'document')).rejects.toThrow(/429/);
  });
});
