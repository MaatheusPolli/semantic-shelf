import { readFileSync } from 'node:fs';
import pg from 'pg';
import {
  HashingEmbeddingProvider,
  PgProductStore,
  VoyageEmbeddingProvider,
  ingest,
  type EmbeddingProvider,
  type Product,
} from '../packages/core/src/index.js';

const file = process.argv[2] ?? 'data/catalogo/produtos.json';
const products = JSON.parse(readFileSync(file, 'utf8')) as Product[];

const provider: EmbeddingProvider = process.env.VOYAGE_API_KEY
  ? new VoyageEmbeddingProvider(process.env.VOYAGE_API_KEY)
  : new HashingEmbeddingProvider(1024);

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const run = await ingest(products, provider, new PgProductStore(pool));
console.log(
  `modelo=${run.model} vistos=${run.productsSeen} embedados=${run.embedded} tokens=${run.tokens} custo=US$${run.costUsd.toFixed(4)}`,
);
await pool.end();
