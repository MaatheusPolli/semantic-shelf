import { describe, expect, it } from 'vitest';
import { buildSearchText, enrich, recipeHash, type Product } from '../../packages/core/src/index.js';

const base: Product = {
  id: 'P1',
  name: 'Tênis de Corrida Nike X100 azul',
  brand: 'Nike',
  category: 'Calçados',
  subcategory: 'Tênis esportivo',
  price: 399.9,
  inStock: true,
  attributes: { tamanho: 42, cor: 'azul' },
  description: 'Tênis leve, ideal para corrida.',
};

describe('enrich', () => {
  it('mesma receita e produto produzem o mesmo texto e hash', () => {
    expect(enrich(base)).toEqual(enrich({ ...base }));
  });

  it('inclui marca, categoria e atributos em ordem estável', () => {
    const text = buildSearchText({ ...base, attributes: { tamanho: 42, cor: 'azul' } });
    expect(text).toContain('Marca: Nike');
    expect(text).toContain('Calçados > Tênis esportivo');
    expect(text).toContain('Atributos: cor: azul; tamanho: 42');
    expect(buildSearchText({ ...base, attributes: { cor: 'azul', tamanho: 42 } })).toBe(text);
  });

  it('mudar o produto muda o hash', () => {
    expect(enrich({ ...base, description: 'outra' }).hash).not.toBe(enrich(base).hash);
  });

  it('mudar a versão da receita muda o hash (força reindexação)', () => {
    const text = buildSearchText(base);
    expect(recipeHash(text, 1)).not.toBe(recipeHash(text, 2));
  });

  it('preço não entra no texto (mudança de preço não reembeda)', () => {
    expect(enrich({ ...base, price: 1 }).hash).toBe(enrich(base).hash);
  });
});
