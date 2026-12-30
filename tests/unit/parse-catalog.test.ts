import { describe, expect, it } from 'vitest';
import { enrich, generateCatalog, parseCatalog } from '../../packages/core/src/index.js';

const HEADER = 'id,name,brand,category,subcategory,price,inStock,description,attr.cor,attr.tamanho';

describe('parseCatalog — CSV', () => {
  it('converte linhas em produtos, com aspas, vírgulas, quebras de linha e BOM', () => {
    const csv = `\uFEFF${HEADER}\r\nP1,"Tênis ""Run"", leve",Nike,Calçados,Tênis,199.90,false,"linha 1\nlinha 2",azul,42\r\nP2,Mouse,Logitech,Informática,,89,sim,,,\r\n`;
    expect(parseCatalog(csv, 'csv')).toEqual([
      {
        id: 'P1', name: 'Tênis "Run", leve', brand: 'Nike', category: 'Calçados', subcategory: 'Tênis',
        price: 199.9, inStock: false, description: 'linha 1\nlinha 2', attributes: { cor: 'azul', tamanho: '42' },
      },
      { id: 'P2', name: 'Mouse', brand: 'Logitech', category: 'Informática', price: 89, inStock: true, description: '', attributes: {} },
    ]);
  });

  it('aceita ponto e vírgula e preço no formato brasileiro (Excel PT-BR)', () => {
    const csv = 'id;name;brand;category;price;inStock\nP1;Notebook;Dell;Informática;4.299,90;não\nP2;TV;LG;TV;1.500;1\n';
    const [a, b] = parseCatalog(csv, 'csv');
    expect(a).toMatchObject({ price: 4299.9, inStock: false });
    expect(b).toMatchObject({ price: 1500, inStock: true });
  });

  it('gera o mesmo hash que o JSON equivalente (não força reembedar)', () => {
    const p = generateCatalog(1)[0]!;
    const keys = Object.keys(p.attributes);
    const cell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['id', 'name', 'brand', 'category', 'subcategory', 'price', 'inStock', 'description', ...keys.map((k) => `attr.${k}`)];
    const row = [p.id, p.name, p.brand, p.category, p.subcategory, p.price, p.inStock, p.description, ...keys.map((k) => p.attributes[k])];
    const [parsed] = parseCatalog(`${header.join(',')}\n${row.map(cell).join(',')}`, 'csv');
    expect(enrich(parsed!).hash).toBe(enrich(p).hash);
  });

  it.each([
    ['coluna obrigatória ausente', 'id,name,brand,category\nP1,a,b,c', /price/],
    ['coluna desconhecida', `${HEADER},preco\n`, /preco/],
    ['preço inválido', `${HEADER}\nP1,a,b,c,,abc,true,,,`, /linha 2.*price/],
    ['preço vazio', `${HEADER}\nP1,a,b,c,,,true,,,`, /linha 2.*price/],
    ['estoque inválido', `${HEADER}\nP1,a,b,c,,1,talvez,,,`, /linha 2.*inStock/],
    ['campo obrigatório vazio', `${HEADER}\nP1,,b,c,,1,true,,,`, /linha 2.*name/],
    ['número de colunas errado', `${HEADER}\nP1,a`, /linha 2/],
    ['aspas não fechadas', `${HEADER}\nP1,"a,b,c,,1,true,,,`, /aspas/],
    ['id repetido', `${HEADER}\nP1,a,b,c,,1,true,,,\nP1,a,b,c,,1,true,,,`, /linha 3.*P1/],
    ['sem produtos', `${HEADER}\n`, /vazio/],
  ])('rejeita %s', (_name, csv, error) => {
    expect(() => parseCatalog(csv, 'csv')).toThrow(error);
  });
});

describe('parseCatalog — JSON', () => {
  it('aceita o catálogo gerado sem alterar nada', () => {
    const catalog = generateCatalog(50);
    expect(parseCatalog(JSON.stringify(catalog), 'json')).toEqual(catalog);
  });

  it.each([
    ['não é lista', '{}', /inválido/],
    ['preço negativo', JSON.stringify([{ ...generateCatalog(1)[0], price: -1 }]), /item 1.*price/],
    ['id repetido', JSON.stringify([generateCatalog(1)[0], generateCatalog(1)[0]]), /item 2.*repetido/],
    ['malformado', '[', /JSON/],
  ])('rejeita JSON que %s', (_name, json, error) => {
    expect(() => parseCatalog(json, 'json')).toThrow(error);
  });
});
