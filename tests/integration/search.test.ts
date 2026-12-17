import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  HashingEmbeddingProvider,
  PgProductStore,
  PgSearchIndex,
  generateCatalog,
  ingest,
  search,
  type SearchDeps,
} from '../../packages/core/src/index.js';

function dockerAvailable(): boolean {
  try {
    execSync('docker info', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

describe.skipIf(!dockerAvailable())('integração pgvector (Testcontainers)', () => {
  let container: { stop(): Promise<unknown> };
  let pool: pg.Pool;
  let deps: SearchDeps;

  beforeAll(async () => {
    const { PostgreSqlContainer } = await import('@testcontainers/postgresql');
    const c = await new PostgreSqlContainer('pgvector/pgvector:pg16').start();
    container = c;
    pool = new pg.Pool({ connectionString: c.getConnectionUri() });
    await pool.query(readFileSync('db/schema.sql', 'utf8'));
    const embeddings = new HashingEmbeddingProvider(1024);
    await ingest(generateCatalog(500), embeddings, new PgProductStore(pool));
    deps = { index: new PgSearchIndex(pool), embeddings };
  }, 180_000);

  afterAll(async () => {
    await pool?.end();
    await container?.stop();
  });

  it('busca híbrida retorna resultados relevantes', async () => {
    const res = await search(deps, { q: 'tênis de corrida' });
    expect(res.results[0]?.product.subcategory).toBe('Tênis esportivo');
  });

  it('pré-filtro de marca nunca vaza outra marca', async () => {
    for (const mode of ['vector', 'text', 'hybrid'] as const) {
      const res = await search(deps, { q: 'notebook gamer', mode, filters: { brands: ['Stanley'] }, pageSize: 50 });
      expect(res.results.every((r) => r.product.brand === 'Stanley')).toBe(true);
    }
  });

  it('reingestão sem mudanças não reembeda', async () => {
    const run = await ingest(generateCatalog(500), deps.embeddings, new PgProductStore(pool));
    expect(run.embedded).toBe(0);
  });
});
