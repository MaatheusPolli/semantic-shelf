import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import {
  ClaudeReranker,
  HashingEmbeddingProvider,
  MemoryProductStore,
  MemorySearchIndex,
  VoyageEmbeddingProvider,
  buildUnderstanding,
  evaluate,
  fulltextBaseline,
  ingest,
  labelCatalog,
  renderMarkdown,
  search,
  type EmbeddingProvider,
  type Product,
  type RankingSystem,
  type SearchDeps,
  type SystemReport,
} from '../packages/core/src/index.js';

// variáveis já definidas no ambiente têm prioridade sobre o .env
if (existsSync('.env')) process.loadEnvFile('.env');

const catalog = JSON.parse(readFileSync('data/catalogo/produtos.json', 'utf8')) as Product[];
const labeled = labelCatalog(catalog);
mkdirSync('data/eval', { recursive: true });
writeFileSync('data/eval/consultas.jsonl', labeled.map((l) => JSON.stringify(l)).join('\n') + '\n');

const embeddings: EmbeddingProvider = process.env.VOYAGE_API_KEY
  ? new VoyageEmbeddingProvider(process.env.VOYAGE_API_KEY)
  : new HashingEmbeddingProvider(1024);

const store = new MemoryProductStore();
const run = await ingest(catalog, embeddings, store);
const index = new MemorySearchIndex(store);
const understanding = buildUnderstanding(
  catalog.map((p) => `${p.name} ${p.category} ${p.subcategory ?? ''} ${p.description}`),
  catalog.map((p) => p.brand),
);
const deps: SearchDeps = { index, embeddings, understanding };

const viaSearch = (name: string, mode: 'vector' | 'hybrid', extra: Partial<SearchDeps> = {}, rerank = false): RankingSystem => ({
  name,
  run: async (q, k) =>
    (await search({ ...deps, ...extra }, { q, mode, pageSize: k, rerank })).results.map((r) => r.product.id),
});

const systems: RankingSystem[] = [
  fulltextBaseline(index),
  viaSearch('vetorial', 'vector'),
  viaSearch('híbrida (RRF)', 'hybrid'),
];
if (process.env.ANTHROPIC_API_KEY) {
  systems.push(viaSearch('híbrida + rerank', 'hybrid', { reranker: new ClaudeReranker() }, true));
}

// aquecimento (JIT + índice BM25) antes de medir latência
await systems[0]!.run('aquecimento', 20);

const reports: SystemReport[] = [];
for (const s of systems) {
  reports.push(await evaluate(s, labeled));
  console.log(`${s.name.padEnd(24)} NDCG@10=${reports.at(-1)!.ndcg10.toFixed(3)}`);
}

const md = renderMarkdown(reports, {
  Catálogo: `${catalog.length} produtos sintéticos (seed 42)`,
  Consultas: `${labeled.length} rotuladas por regras (\`data/eval/consultas.jsonl\`)`,
  Embeddings: `${embeddings.model}${embeddings.model.startsWith('hashing') ? ' (fixture local, não semântico — ver nota)' : ''}`,
  'Custo de embedding': `US$ ${run.costUsd.toFixed(4)} (${run.tokens} tokens)`,
  Rerank: process.env.ANTHROPIC_API_KEY ? 'claude-opus-5 sobre os top-20' : 'não executado (sem ANTHROPIC_API_KEY)',
  Índice: 'em memória (busca exata + BM25); latências não representam o Postgres',
});
mkdirSync('report', { recursive: true });
const notes = `## Notas de leitura

- **Baseline honesto**: o full-text usa BM25 com stemming, remoção de acentos e stopwords PT-BR — não é um \`LIKE\`.
- **"vetorial" e "híbrida" incluem o entendimento de consulta** (spellcheck, sinônimos e filtros implícitos); o baseline recebe a consulta crua. O ganho em *digitação* e *filtro* vem principalmente daí.
- **Com o embedding de fixture (hashing)**, o vetor só captura sobreposição lexical/morfológica, então as consultas *semânticas* sem palavras em comum com o catálogo (ex.: "sapato pra academia", "máquina de fazer café") continuam em 0. É exatamente o caso que embeddings reais (\`VOYAGE_API_KEY\`) e o rerank (\`ANTHROPIC_API_KEY\`) devem resolver — rode \`pnpm eval\` com as chaves para medir.
- Os sinônimos **não** foram ajustados olhando este conjunto de avaliação, para não inflar o resultado.
`;
writeFileSync('report/eval.md', `${md}\n${notes}`);
writeFileSync('report/eval.json', JSON.stringify(reports, null, 2));
console.log('report/eval.md gravado');
