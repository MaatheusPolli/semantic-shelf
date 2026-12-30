import { existsSync } from 'node:fs';
import pg from 'pg';
import {
  EVAL_QUERIES,
  HashingEmbeddingProvider,
  PgProductStore,
  PgSearchIndex,
  buildUnderstanding,
  generateCatalog,
  ingest,
  percentile,
  search,
} from '../packages/core/src/index.js';

// variáveis já definidas no ambiente têm prioridade sobre o .env
if (existsSync('.env')) process.loadEnvFile('.env');

/**
 * Benchmark de latência da busca híbrida (sem rerank) no Postgres/pgvector.
 * Uso: DATABASE_URL=... pnpm bench [produtos=50000] [rodadas=10]
 * Meta do projeto: p95 < 150 ms em 50 mil produtos.
 */
const count = Number(process.argv[2] ?? 50_000);
const rounds = Number(process.argv[3] ?? 10);
if (!process.env.DATABASE_URL) throw new Error('Defina DATABASE_URL (ex.: pnpm db:up)');

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
const embeddings = new HashingEmbeddingProvider(1024);
const catalog = generateCatalog(count, 42);

console.log(`Ingerindo ${count} produtos (incremental)…`);
const t0 = performance.now();
for (let i = 0; i < catalog.length; i += 2000) {
  await ingest(catalog.slice(i, i + 2000), embeddings, new PgProductStore(pool));
}
console.log(`Ingestão: ${((performance.now() - t0) / 1000).toFixed(1)} s`);
await pool.query('ANALYZE products; ANALYZE product_embeddings;');

const understanding = buildUnderstanding(catalog.slice(0, 5000).map((p) => `${p.name} ${p.description}`), catalog.map((p) => p.brand));
const deps = { index: new PgSearchIndex(pool), embeddings, understanding };

// aquecimento
for (const q of EVAL_QUERIES.slice(0, 5)) await search(deps, { q: q.q });

const lat: number[] = [];
for (let r = 0; r < rounds; r++) {
  for (const { q } of EVAL_QUERIES) {
    const s = performance.now();
    await search(deps, { q });
    lat.push(performance.now() - s);
  }
}
const p = (x: number) => percentile(lat, x).toFixed(1);
console.log(`\n${lat.length} buscas híbridas em ${count} produtos`);
console.log(`p50=${p(50)} ms  p95=${p(95)} ms  p99=${p(99)} ms  → meta p95 < 150 ms: ${percentile(lat, 95) < 150 ? 'OK' : 'NÃO ATINGIDA'}`);
await pool.end();
