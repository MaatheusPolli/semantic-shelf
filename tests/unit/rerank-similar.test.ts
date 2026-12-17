import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ClaudeReranker,
  HashingEmbeddingProvider,
  MemoryProductStore,
  MemorySearchIndex,
  applyRerank,
  generateCatalog,
  ingest,
  search,
  similarProducts,
  type Reranker,
  type SearchDeps,
  type SearchResult,
} from '../../packages/core/src/index.js';

let deps: SearchDeps;
const embeddings = new HashingEmbeddingProvider(256);

beforeAll(async () => {
  const store = new MemoryProductStore();
  await ingest(generateCatalog(600), embeddings, store);
  deps = { index: new MemorySearchIndex(store), embeddings };
});

/** Reranker falso: nota alta para produtos cujo id termina em dígito par. */
const evenFirst: Reranker = {
  name: 'fake',
  rerank: async (_q, products) => products.map((p) => ({ id: p.id, score: Number(p.id.at(-1)) % 2 === 0 ? 3 : 1 })),
};

describe('applyRerank', () => {
  const mk = (id: string, rrf: number): SearchResult =>
    ({ product: { id } as SearchResult['product'], scores: { rrf }, matchedBy: ['text'] });

  it('reordena só os top-N, estável em empates, e anexa rerankScore', async () => {
    const input = ['P1', 'P2', 'P3', 'P4', 'P5'].map((id, i) => mk(id, 1 - i / 10));
    const { results } = await applyRerank(evenFirst, 'q', input, 4);
    expect(results.map((r) => r.product.id)).toEqual(['P2', 'P4', 'P1', 'P3', 'P5']);
    expect(results[0]!.scores.rerank).toBe(3);
    expect(results[4]!.scores.rerank).toBeUndefined();
  });

  it('falha do LLM mantém a ordem original e reporta erro', async () => {
    const broken: Reranker = { name: 'x', rerank: async () => { throw new Error('timeout'); } };
    const input = [mk('A', 1), mk('B', 0.5)];
    const r = await applyRerank(broken, 'q', input);
    expect(r.results).toBe(input);
    expect(r.error).toBe('timeout');
  });
});

describe('search com rerank', () => {
  it('rerank=true reordena antes de paginar', async () => {
    const res = await search({ ...deps, reranker: evenFirst }, { q: 'tênis corrida', rerank: true, pageSize: 5 });
    expect(res.results.every((r) => r.scores.rerank === 3)).toBe(true);
  });

  it('sem rerank=true o reranker não é chamado', async () => {
    const spy = vi.fn(evenFirst.rerank);
    const res = await search({ ...deps, reranker: { name: 'spy', rerank: spy } }, { q: 'tênis' });
    expect(spy).not.toHaveBeenCalled();
    expect(res.results[0]!.scores.rerank).toBeUndefined();
  });

  it('erro do rerank é exposto sem derrubar a busca', async () => {
    const broken: Reranker = { name: 'x', rerank: async () => { throw new Error('429'); } };
    const res = await search({ ...deps, reranker: broken }, { q: 'notebook', rerank: true });
    expect(res.results.length).toBeGreaterThan(0);
    expect(res.rerankError).toBe('429');
  });
});

describe('ClaudeReranker', () => {
  const products = generateCatalog(3);

  function fakeClient(response: unknown) {
    const parse = vi.fn(async () => response);
    return { client: { messages: { parse } } as never, parse };
  }

  it('usa structured outputs, limita notas a 0–3 e zera omitidos/ids inventados', async () => {
    const { client, parse } = fakeClient({
      stop_reason: 'end_turn',
      parsed_output: {
        ranking: [
          { id: products[0]!.id, score: 5 },
          { id: products[1]!.id, score: 2 },
          { id: 'INVENTADO', score: 3 },
        ],
      },
    });
    const r = new ClaudeReranker(client);
    const scores = await r.rerank('tênis azul', products);
    expect(scores).toEqual([
      { id: products[0]!.id, score: 3 },
      { id: products[1]!.id, score: 2 },
      { id: products[2]!.id, score: 0 },
    ]);
    const req = (parse.mock.calls[0] as unknown as [Record<string, any>])[0];
    expect(req.model).toBe('claude-opus-5');
    expect(req.output_config.format).toBeDefined();
    expect(req.messages[0].content).toContain(products[2]!.id);
  });

  it('recusa ou saída inválida viram erro (tratado por applyRerank)', async () => {
    const { client } = fakeClient({ stop_reason: 'refusal', parsed_output: null });
    await expect(new ClaudeReranker(client).rerank('q', products)).rejects.toThrow(/refusal/);
  });

  it('lista vazia não chama a API', async () => {
    const { client, parse } = fakeClient({});
    expect(await new ClaudeReranker(client).rerank('q', [])).toEqual([]);
    expect(parse).not.toHaveBeenCalled();
  });
});

describe('similarProducts', () => {
  it('retorna vizinhos da mesma categoria, sem o próprio produto', async () => {
    const source = (await deps.index.getProducts(['P00001'])).get('P00001')!;
    const sims = await similarProducts(deps.index, embeddings.model, 'P00001', { k: 5 });
    expect(sims).toHaveLength(5);
    for (const s of sims!) {
      expect(s.product.id).not.toBe('P00001');
      expect(s.product.category).toBe(source.category);
      expect(s.matchedBy).toEqual(['vector']);
    }
    const scores = sims!.map((s) => s.scores.vector!);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });

  it('sameCategory=false e filtros adicionais', async () => {
    const sims = await similarProducts(deps.index, embeddings.model, 'P00001', { k: 5, sameCategory: false, filters: { inStock: true } });
    expect(sims!.every((s) => s.product.inStock)).toBe(true);
  });

  it('produto inexistente → undefined', async () => {
    expect(await similarProducts(deps.index, embeddings.model, 'NAO-EXISTE')).toBeUndefined();
  });
});
