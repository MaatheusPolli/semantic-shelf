import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createContext, facetsOf } from '../../apps/api/src/context.js';
import { buildApp } from '../../apps/api/src/server.js';
import { generateCatalog } from '../../packages/core/src/index.js';

let app: FastifyInstance;

beforeAll(async () => {
  const file = join(tmpdir(), `shelf-api-${process.pid}.json`);
  writeFileSync(file, JSON.stringify(generateCatalog(400)));
  // ambiente sem chaves e sem banco → memória + embedding de fixture
  app = await buildApp(await createContext({ CATALOG_FILE: file }));
});

afterAll(() => app.close());

const get = (url: string) => app.inject({ method: 'GET', url });

describe('API', () => {
  it('GET /health', async () => {
    const res = await get('/health');
    expect(res.json()).toEqual({ status: 'ok', backend: 'memory', embeddingModel: 'hashing-1024', reranker: null });
  });

  it('GET /facets', async () => {
    const f = (await get('/facets')).json();
    expect(f.brands).toContain('Nike');
    expect(f.price.min).toBeLessThan(f.price.max);
  });

  it('GET /buscar com filtros por query string', async () => {
    const res = await get('/buscar?q=notebook&brands=Dell,Lenovo&maxPrice=6000&pageSize=5');
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.results.length).toBeGreaterThan(0);
    for (const r of body.results) {
      expect(['Dell', 'Lenovo']).toContain(r.product.brand);
      expect(r.product.price).toBeLessThanOrEqual(6000);
      expect(r.scores.rrf).toBeGreaterThan(0);
    }
    expect(body.rerankAvailable).toBe(false);
    expect(body.suggestions).toEqual([]);
  });

  it('GET /buscar sem resultados devolve sugestões (RF08)', async () => {
    const body = (await get('/buscar?q=notebook&maxPrice=1')).json();
    expect(body.results).toEqual([]);
    expect(body.suggestions[0]).toMatchObject({ reason: 'sem-filtros' });
  });

  it('understand=false usa a consulta literal (baseline)', async () => {
    const lit = (await get('/buscar?q=notbook%20dell&mode=text&understand=false')).json();
    expect(lit.interpreted).toBeUndefined();
    const smart = (await get('/buscar?q=notbook%20dell&mode=text')).json();
    expect(smart.interpreted.corrections).toEqual([{ from: 'notbook', to: 'notebook' }]);
    expect(smart.results.every((r: { product: { brand: string } }) => r.product.brand === 'Dell')).toBe(true);
  });

  it('GET /buscar valida parâmetros', async () => {
    expect((await get('/buscar?q=x&mode=magic')).statusCode).toBe(400);
    expect((await get('/buscar?q=x&pageSize=500')).statusCode).toBe(400);
  });

  it('GET /produtos/:id/similares', async () => {
    const body = (await get('/produtos/P00001/similares?k=4')).json();
    expect(body.results).toHaveLength(4);
    expect((await get('/produtos/NOPE/similares')).statusCode).toBe(404);
    expect((await get('/produtos/P00001/similares?k=0')).statusCode).toBe(400);
  });

  it('CATALOG_FILE aceita CSV', async () => {
    const file = join(tmpdir(), `shelf-api-${process.pid}.csv`);
    writeFileSync(file, 'id;name;brand;category;price\nC1;Mouse Sem Fio;Logitech;Informática;89,90\n');
    const ctx = await createContext({ CATALOG_FILE: file });
    expect(ctx.facets).toEqual({ brands: ['Logitech'], categories: ['Informática'], price: { min: 89, max: 90 } });
    await ctx.close();
  });

  it('facetsOf', () => {
    expect(facetsOf(generateCatalog(10)).categories.length).toBeGreaterThan(0);
  });
});
