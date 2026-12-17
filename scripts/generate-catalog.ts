import { writeFileSync } from 'node:fs';
import { generateCatalog } from '../packages/core/src/index.js';

const count = Number(process.argv[2] ?? 5000);
const out = process.argv[3] ?? 'data/catalogo/produtos.json';
writeFileSync(out, JSON.stringify(generateCatalog(count, 42), null, 2));
console.log(`${count} produtos gravados em ${out}`);
