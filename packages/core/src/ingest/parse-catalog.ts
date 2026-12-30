import { z } from 'zod';
import type { Product } from '../domain/product.js';

export type CatalogFormat = 'csv' | 'json';

const text = z.string().trim().min(1);

const ProductSchema = z.object({
  id: text.max(64), // mesmo limite da rota de similares
  name: text,
  brand: text,
  category: text,
  subcategory: z.string().optional(),
  price: z.number().nonnegative().max(99_999_999.99), // numeric(10,2) no schema
  inStock: z.boolean().default(true),
  attributes: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
  description: z.string().default(''),
});

const COLUMNS = ['id', 'name', 'brand', 'category', 'subcategory', 'price', 'inStock', 'description'];
const REQUIRED = ['id', 'name', 'brand', 'category', 'price'];
const ATTR_PREFIX = 'attr.';
const BOOLEANS: Record<string, boolean> = { true: true, false: false, '1': true, '0': false, sim: true, não: false, nao: false };

export function catalogFormat(path: string): CatalogFormat {
  return path.toLowerCase().endsWith('.csv') ? 'csv' : 'json';
}

/**
 * Lê e valida um catálogo. Qualquer linha inválida rejeita o arquivo inteiro.
 * CSV: cabeçalho obrigatório, separador `,` ou `;`, atributos em colunas `attr.<nome>`.
 */
export function parseCatalog(content: string, format: CatalogFormat): Product[] {
  const body = content.replace(/^\uFEFF/, '');
  const items = format === 'csv' ? fromCsv(body) : fromJson(body);
  if (items.length === 0) throw new Error('Catálogo vazio');

  const seen = new Set<string>();
  return items.map(({ value, where }) => {
    const parsed = ProductSchema.safeParse(value);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`Catálogo inválido (${where}) ${issues}`);
    }
    const product = parsed.data as Product;
    if (seen.has(product.id)) throw new Error(`Catálogo inválido (${where}) id repetido: ${product.id}`);
    seen.add(product.id);
    return product;
  });
}

interface Item {
  value: unknown;
  where: string;
}

function fromJson(body: string): Item[] {
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch (err) {
    throw new Error(`JSON inválido: ${(err as Error).message}`);
  }
  if (!Array.isArray(data)) throw new Error('Catálogo inválido: o JSON deve ser uma lista de produtos');
  return data.map((value, i) => ({ value, where: `item ${i + 1}` }));
}

function fromCsv(body: string): Item[] {
  const header = body.split(/\r?\n/, 1)[0]!;
  const delimiter = header.includes(';') ? ';' : ',';
  const [head, ...rows] = readRecords(body, delimiter);
  if (!head) return [];

  const columns = head.cells.map((c) => c.trim());
  const unknown = columns.filter((c) => !COLUMNS.includes(c) && !c.startsWith(ATTR_PREFIX));
  if (unknown.length) throw new Error(`CSV com coluna desconhecida: ${unknown.join(', ')}`);
  const missing = REQUIRED.filter((c) => !columns.includes(c));
  if (missing.length) throw new Error(`CSV sem coluna obrigatória: ${missing.join(', ')}`);
  const repeated = columns.filter((c, i) => columns.indexOf(c) !== i);
  if (repeated.length) throw new Error(`CSV com coluna repetida: ${repeated.join(', ')}`);

  return rows.map(({ cells, line }) => {
    const where = `linha ${line}`;
    if (cells.length !== columns.length) {
      throw new Error(`Catálogo inválido (${where}) esperadas ${columns.length} colunas, lidas ${cells.length}`);
    }
    const value: Record<string, unknown> = {};
    const attributes: Record<string, string> = {};
    columns.forEach((column, i) => {
      const cell = cells[i]!;
      if (column.startsWith(ATTR_PREFIX)) {
        if (cell !== '') attributes[column.slice(ATTR_PREFIX.length)] = cell;
      } else if (column === 'price') value.price = toPrice(cell);
      else if (column === 'inStock') value.inStock = cell === '' ? undefined : (BOOLEANS[cell.trim().toLowerCase()] ?? cell);
      else if (column !== 'subcategory' || cell !== '') value[column] = cell;
    });
    return { value: { ...value, attributes }, where };
  });
}

/** "1299.90", "1.299,90" e "89,9" → número; o resto fica como texto para o schema rejeitar. */
function toPrice(cell: string): number | string {
  const s = cell.trim();
  if (/^(\d{1,3}(\.\d{3})+|\d+),\d{1,2}$/.test(s) || /^\d{1,3}(\.\d{3})+$/.test(s)) {
    return Number(s.replace(/\./g, '').replace(',', '.'));
  }
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : s;
}

/** Leitor RFC 4180: campos entre aspas podem ter separador, quebra de linha e "" como aspas. */
function readRecords(body: string, delimiter: string): { cells: string[]; line: number }[] {
  const records: { cells: string[]; line: number }[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let start = 1;
  const endRecord = () => {
    cells.push(cell);
    if (cells.length > 1 || cells[0] !== '') records.push({ cells, line: start }); // ignora linhas em branco
    cells = [];
    cell = '';
  };

  for (let i = 0; i < body.length; i++) {
    const c = body[i]!;
    if (c === '\n') line++;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (body[i + 1] === '"') cell += body[++i];
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === delimiter) {
      cells.push(cell);
      cell = '';
    } else if (c === '\n') {
      endRecord();
      start = line;
    } else if (c !== '\r') cell += c;
  }
  if (quoted) throw new Error(`Catálogo inválido (linha ${start}) aspas não fechadas`);
  endRecord();
  return records;
}
