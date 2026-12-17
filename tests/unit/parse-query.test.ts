import { describe, expect, it } from 'vitest';
import {
  HashingEmbeddingProvider,
  MemoryProductStore,
  MemorySearchIndex,
  buildUnderstanding,
  generateCatalog,
  ingest,
  interpretQuery,
  parseQuery,
  search,
} from '../../packages/core/src/index.js';

const BRANDS = ['Nike', 'Adidas', 'Dell', 'Track&Field', 'Tok&Stok'];

describe('parseQuery', () => {
  it('"notebook até 3 mil" extrai preço máximo', () => {
    expect(parseQuery('notebook até 3 mil', BRANDS)).toEqual({ text: 'notebook', filters: { maxPrice: 3000 }, attributes: {} });
  });

  it('"tênis nike 42" extrai marca e tamanho', () => {
    const p = parseQuery('tênis nike 42', BRANDS);
    expect(p.filters.brands).toEqual(['Nike']);
    expect(p.attributes).toEqual({ tamanho: '42' });
    expect(p.text).toBe('tenis');
  });

  it('faixa de preço, R$ e estoque', () => {
    expect(parseQuery('air fryer entre 200 e 500 reais em estoque').filters).toEqual({ minPrice: 200, maxPrice: 500, inStock: true });
    expect(parseQuery('cadeira abaixo de R$ 800').filters).toEqual({ maxPrice: 800 });
    expect(parseQuery('celular acima de 2,5k').filters).toEqual({ minPrice: 2500 });
    expect(parseQuery('mouse até 1.500').filters).toEqual({ maxPrice: 1500 });
  });

  it('tamanho explícito de roupa', () => {
    expect(parseQuery('moletom tamanho gg').attributes).toEqual({ tamanho: 'GG' });
  });

  it('marcas com caracteres especiais', () => {
    expect(parseQuery('camiseta track field').filters).toEqual({});
    expect(parseQuery('estante tok stok', BRANDS).filters.brands).toEqual(['Tok&Stok']);
  });

  it('não confunde números de especificação com tamanho', () => {
    expect(parseQuery('notebook 16gb').attributes).toEqual({});
  });
});

describe('interpretQuery + search', () => {
  it('corrige, expande, extrai filtros e respeita filtro explícito', async () => {
    const catalog = generateCatalog(600);
    const u = buildUnderstanding(catalog.map((p) => `${p.name} ${p.description}`), catalog.map((p) => p.brand));
    const i = interpretQuery(u, 'laptpo dell até 4 mil', { maxPrice: 3000 });
    expect(i.corrections[0]).toEqual({ from: 'laptpo', to: 'laptop' });
    expect(i.synonyms).toContain('notebook');
    expect(i.filters).toEqual({ maxPrice: 3000, brands: ['Dell'] });

    const store = new MemoryProductStore();
    const embeddings = new HashingEmbeddingProvider(256);
    await ingest(catalog, embeddings, store);
    const res = await search(
      { index: new MemorySearchIndex(store), embeddings, understanding: u },
      { q: 'laptpo dell até 4 mil' },
    );
    expect(res.interpreted?.filters).toEqual({ maxPrice: 4000, brands: ['Dell'] });
    expect(res.results.length).toBeGreaterThan(0);
    for (const r of res.results) {
      expect(r.product.brand).toBe('Dell');
      expect(r.product.price).toBeLessThanOrEqual(4000);
    }
  });
});
