import { beforeAll, describe, expect, it } from 'vitest';
import {
  Bm25,
  HashingEmbeddingProvider,
  MemoryProductStore,
  MemorySearchIndex,
  buildFilterSql,
  generateCatalog,
  ingest,
  matchesFilters,
  search,
  stem,
  tokenize,
  type SearchDeps,
} from '../../packages/core/src/index.js';

let deps: SearchDeps;

beforeAll(async () => {
  const store = new MemoryProductStore();
  const embeddings = new HashingEmbeddingProvider(256);
  await ingest(generateCatalog(800), embeddings, store);
  deps = { index: new MemorySearchIndex(store), embeddings };
});

describe('search (híbrida em memória)', () => {
  it('encontra tênis de corrida e expõe scores', async () => {
    const res = await search(deps, { q: 'tênis de corrida azul' });
    expect(res.results).toHaveLength(10);
    const top = res.results[0]!;
    expect(top.product.subcategory).toBe('Tênis esportivo');
    expect(top.scores.rrf).toBeGreaterThan(0);
    expect(top.matchedBy.length).toBeGreaterThan(0);
  });

  it('modos text e vector usam só a lista correspondente', async () => {
    const t = await search(deps, { q: 'notebook', mode: 'text' });
    expect(t.results.every((r) => r.matchedBy.join() === 'text')).toBe(true);
    const v = await search(deps, { q: 'notebook', mode: 'vector' });
    expect(v.results.every((r) => r.matchedBy.join() === 'vector')).toBe(true);
  });

  it('pagina sem repetir resultados', async () => {
    const p1 = await search(deps, { q: 'cadeira', page: 1, pageSize: 5 });
    const p2 = await search(deps, { q: 'cadeira', page: 2, pageSize: 5 });
    const ids = [...p1.results, ...p2.results].map((r) => r.product.id);
    expect(new Set(ids).size).toBe(10);
  });

  it('consulta vazia retorna vazio', async () => {
    expect((await search(deps, { q: '   ' })).results).toEqual([]);
  });
});

describe('pré-filtro', () => {
  it('filtro de marca NUNCA retorna outra marca, mesmo com marca rara no top-k', async () => {
    // "Stanley" só existe em Esporte; a consulta puxa notebooks — um pós-filtro sobre o top-k
    // vetorial devolveria zero. O pré-filtro devolve só Stanley.
    for (const mode of ['vector', 'text', 'hybrid'] as const) {
      const res = await search(deps, { q: 'notebook gamer potente', mode, filters: { brands: ['stanley'] }, pageSize: 50 });
      expect(res.results.every((r) => r.product.brand === 'Stanley')).toBe(true);
      if (mode !== 'text') expect(res.results.length).toBeGreaterThan(0);
    }
  });

  it('respeita faixa de preço, categoria e estoque', async () => {
    const res = await search(deps, {
      q: 'notebook',
      filters: { minPrice: 2000, maxPrice: 5000, categories: ['informática'], inStock: true },
      pageSize: 100,
    });
    expect(res.results.length).toBeGreaterThan(0);
    for (const r of res.results) {
      expect(r.product.price).toBeGreaterThanOrEqual(2000);
      expect(r.product.price).toBeLessThanOrEqual(5000);
      expect(r.product.category).toBe('Informática');
      expect(r.product.inStock).toBe(true);
    }
  });

  it('matchesFilters sem filtros aceita tudo', () => {
    expect(matchesFilters({ price: 1, brand: 'x', category: 'y', inStock: false })).toBe(true);
  });

  it('buildFilterSql gera placeholders a partir do índice inicial', () => {
    const f = buildFilterSql({ minPrice: 10, brands: ['Nike'], inStock: true }, 4);
    expect(f.sql).toBe('p.price >= $4 AND lower(p.brand) = ANY($5) AND p.in_stock = $6');
    expect(f.params).toEqual([10, ['nike'], true]);
    expect(buildFilterSql({}, 1).sql).toBe('TRUE');
  });
});

describe('text-search', () => {
  it('tokenize remove acentos, stopwords e plural', () => {
    expect(tokenize('Tênis para Corridas')).toEqual(['teni', 'corrid']);
    expect(stem('notebooks')).toBe(stem('notebook'));
  });

  it('BM25 favorece documento com o termo e lida com reindexação', () => {
    const b = new Bm25();
    b.add('1', 'tenis corrida azul');
    b.add('2', 'sapato social preto');
    b.add('2', 'sapato social azul');
    expect(b.score('corrida', '1')).toBeGreaterThan(b.score('corrida', '2'));
    expect(b.score('azul', '2')).toBeGreaterThan(0);
    expect(b.score('azul', 'inexistente')).toBe(0);
  });
});
