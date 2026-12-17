import { normalizeText } from '../adapters/hashing-embedding.js';
import type { Product } from '../domain/product.js';

type Judge = (p: Product) => number;

export interface EvalQuery {
  q: string;
  /** Tipo de dificuldade — permite quebrar as métricas por categoria de consulta. */
  kind: 'lexical' | 'semantica' | 'digitacao' | 'filtro';
  judge: Judge;
}

export interface LabeledQuery {
  q: string;
  kind: EvalQuery['kind'];
  /** id → relevância graduada (1–3); ausentes = 0. */
  judgments: Record<string, number>;
}

const n = (s: string | number | undefined) => normalizeText(String(s ?? ''));
const name = (p: Product, s: string) => n(p.name).includes(n(s));
const sub = (p: Product, s: string) => p.subcategory === s;
const desc = (p: Product, s: string) => n(p.description).includes(n(s));
const use = (p: Product, s: string) => desc(p, `ideal para ${s}`);
const attr = (p: Product, k: string, v: string | number) => n(p.attributes[k]) === n(v);
const brand = (p: Product, b: string) => p.brand === b;
const tenis = (p: Product) => sub(p, 'Tênis esportivo');
const notebook = (p: Product) => sub(p, 'Notebook');
const phone = (p: Product) => sub(p, 'Smartphone');

/**
 * Julgamentos por regras explícitas sobre campos estruturados do catálogo sintético —
 * auditáveis e reprodutíveis. Escala: 3 perfeito, 2 relevante, 1 marginal, 0 irrelevante.
 */
export const EVAL_QUERIES: EvalQuery[] = [
  { q: 'tênis de corrida leve azul', kind: 'lexical', judge: (p) =>
    tenis(p) && attr(p, 'cor', 'azul') && (desc(p, 'leve') || use(p, 'corrida')) ? 3 : tenis(p) && attr(p, 'cor', 'azul') ? 2 : tenis(p) ? 1 : 0 },
  { q: 'sapato pra academia', kind: 'semantica', judge: (p) =>
    tenis(p) && (use(p, 'academia') || use(p, 'treino funcional')) ? 3 : tenis(p) ? 2 : p.category === 'Moda' && use(p, 'academia') ? 1 : 0 },
  { q: 'notebook barato pra faculdade', kind: 'semantica', judge: (p) =>
    notebook(p) && p.price <= 3500 && use(p, 'faculdade') ? 3 : notebook(p) && p.price <= 3500 ? 2 : notebook(p) ? 1 : 0 },
  { q: 'laptop para programar', kind: 'semantica', judge: (p) =>
    notebook(p) && use(p, 'programação') ? 3 : notebook(p) && !attr(p, 'ram', '8GB') ? 2 : notebook(p) ? 1 : 0 },
  { q: 'fone para jogar', kind: 'semantica', judge: (p) =>
    name(p, 'Headset') ? 3 : sub(p, 'Periféricos') && use(p, 'jogos') ? 1 : 0 },
  { q: 'fritadeira sem óleo', kind: 'semantica', judge: (p) => (name(p, 'Air Fryer') ? 3 : 0) },
  { q: 'cadeira confortável para home office', kind: 'lexical', judge: (p) =>
    name(p, 'Cadeira') && use(p, 'home office') ? 3 : name(p, 'Cadeira') ? 2 : sub(p, 'Móveis') && use(p, 'home office') ? 1 : 0 },
  { q: 'celular com câmera boa', kind: 'semantica', judge: (p) =>
    phone(p) && desc(p, 'câmera tripla') ? 3 : phone(p) ? 1 : 0 },
  { q: 'roupa para correr', kind: 'semantica', judge: (p) =>
    p.category === 'Moda' && use(p, 'corrida') ? 3
      : p.category === 'Moda' && ['Dry Fit', 'Legging', 'Corta-Vento'].some((s) => name(p, s)) ? 2
      : tenis(p) && use(p, 'corrida') ? 1 : 0 },
  { q: 'blusa de frio', kind: 'semantica', judge: (p) =>
    (name(p, 'Moletom') || name(p, 'Jaqueta')) && use(p, 'frio') ? 3 : name(p, 'Moletom') || name(p, 'Jaqueta') ? 2 : 0 },
  { q: 'presente para quem faz yoga', kind: 'semantica', judge: (p) =>
    name(p, 'Tapete de Yoga') ? 3 : sub(p, 'Fitness') && (use(p, 'yoga') || use(p, 'pilates')) ? 2 : name(p, 'Legging') ? 1 : 0 },
  { q: 'notbook dell', kind: 'digitacao', judge: (p) => (notebook(p) && brand(p, 'Dell') ? 3 : notebook(p) ? 1 : 0) },
  { q: 'tenis nike 42', kind: 'filtro', judge: (p) =>
    tenis(p) && brand(p, 'Nike') && attr(p, 'tamanho', 42) ? 3 : tenis(p) && brand(p, 'Nike') ? 2 : tenis(p) && attr(p, 'tamanho', 42) ? 1 : 0 },
  { q: 'air fryer até 300 reais', kind: 'filtro', judge: (p) =>
    name(p, 'Air Fryer') && p.price <= 300 ? 3 : name(p, 'Air Fryer') ? 1 : 0 },
  { q: 'mouse sem fio', kind: 'lexical', judge: (p) =>
    name(p, 'Mouse') && (name(p, 'Sem Fio') || !attr(p, 'conexao', 'USB')) ? 3 : name(p, 'Mouse') ? 1 : 0 },
  { q: 'sapato social para casamento', kind: 'lexical', judge: (p) =>
    sub(p, 'Sapato social') && use(p, 'casamento') ? 3 : sub(p, 'Sapato social') ? 2 : 0 },
  { q: 'garrafa para manter água gelada', kind: 'semantica', judge: (p) => (name(p, 'Garrafa Térmica') ? 3 : 0) },
  { q: 'teclado silencioso para escrever', kind: 'lexical', judge: (p) =>
    name(p, 'Teclado') && desc(p, 'silencioso') ? 3 : name(p, 'Teclado') ? 2 : 0 },
  { q: 'celular samsung 256gb', kind: 'filtro', judge: (p) =>
    phone(p) && brand(p, 'Samsung') && attr(p, 'armazenamento', '256GB') ? 3 : phone(p) && brand(p, 'Samsung') ? 2 : phone(p) && attr(p, 'armazenamento', '256GB') ? 1 : 0 },
  { q: 'algo para cozinhar arroz', kind: 'semantica', judge: (p) => (name(p, 'Panela Elétrica de Arroz') ? 3 : 0) },
  { q: 'máquina de fazer café', kind: 'semantica', judge: (p) => (name(p, 'Cafeteira') ? 3 : 0) },
  { q: 'equipamento para treinar em casa', kind: 'semantica', judge: (p) =>
    sub(p, 'Fitness') && use(p, 'treino em casa') ? 3
      : ['Halter', 'Kettlebell', 'Faixa Elástica', 'Corda de Pular'].some((s) => name(p, s)) ? 2 : 0 },
  { q: 'mesa pro computador', kind: 'lexical', judge: (p) => (name(p, 'Mesa para Computador') ? 3 : 0) },
  { q: 'câmera para reunião online', kind: 'semantica', judge: (p) =>
    name(p, 'Webcam') ? 3 : name(p, 'Headset') && use(p, 'videochamadas') ? 1 : 0 },
  { q: 'notebook gamer 32gb', kind: 'filtro', judge: (p) =>
    name(p, 'Notebook Gamer') && attr(p, 'ram', '32GB') ? 3 : name(p, 'Notebook Gamer') || (notebook(p) && attr(p, 'ram', '32GB')) ? 2 : notebook(p) ? 1 : 0 },
  { q: 'liquidificador potente', kind: 'lexical', judge: (p) =>
    name(p, 'Liquidificador') && desc(p, 'potente') ? 3 : name(p, 'Liquidificador') ? 2 : 0 },
  { q: 'camiseta que seca rápido', kind: 'semantica', judge: (p) =>
    name(p, 'Camiseta Dry Fit') ? 3 : p.category === 'Moda' && desc(p, 'secagem rápida') ? 2 : 0 },
  { q: 'tênis confortável para caminhada', kind: 'lexical', judge: (p) =>
    tenis(p) && (name(p, 'Caminhada') || use(p, 'caminhada')) ? 3 : tenis(p) && desc(p, 'confortável') ? 2 : tenis(p) ? 1 : 0 },
  { q: 'poltrona para sala', kind: 'lexical', judge: (p) =>
    name(p, 'Poltrona') && use(p, 'sala') ? 3 : name(p, 'Poltrona') ? 2 : 0 },
  { q: 'celular barato', kind: 'semantica', judge: (p) =>
    phone(p) && p.price <= 1500 ? 3 : phone(p) && p.price <= 2500 ? 2 : phone(p) ? 1 : 0 },
  { q: 'liquidificadr mondial', kind: 'digitacao', judge: (p) =>
    name(p, 'Liquidificador') && brand(p, 'Mondial') ? 3 : name(p, 'Liquidificador') ? 1 : 0 },
  { q: 'cadeira gamer reclinavel', kind: 'digitacao', judge: (p) =>
    name(p, 'Cadeira Gamer') && desc(p, 'reclinável') ? 3 : name(p, 'Cadeira Gamer') ? 2 : 0 },
];

export function labelCatalog(catalog: Product[], queries = EVAL_QUERIES): LabeledQuery[] {
  return queries.map(({ q, kind, judge }) => {
    const judgments: Record<string, number> = {};
    for (const p of catalog) {
      const r = judge(p);
      if (r > 0) judgments[p.id] = r;
    }
    return { q, kind, judgments };
  });
}
