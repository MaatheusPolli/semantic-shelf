import { normalizeText } from '../adapters/hashing-embedding.js';

/** Grupos de sinônimos PT-BR (já normalizados: minúsculas, sem acento). O primeiro termo é o canônico. */
export const SYNONYM_GROUPS: string[][] = [
  ['tenis', 'tennis', 'sneaker', 'tenis esportivo'],
  ['notebook', 'laptop', 'ultrabook', 'computador portatil'],
  ['celular', 'smartphone', 'telefone', 'fone movel'],
  ['sapato', 'calcado'],
  ['academia', 'treino', 'musculacao', 'fitness', 'malhar'],
  ['corrida', 'running', 'correr', 'cooper'],
  ['barato', 'economico', 'em conta', 'custo beneficio'],
  ['air fryer', 'fritadeira sem oleo', 'fritadeira eletrica'],
  ['moletom', 'blusa de frio', 'casaco'],
  ['headset', 'fone de ouvido', 'fone gamer'],
  ['camiseta', 'camisa', 'blusa'],
  ['faculdade', 'estudos', 'universidade', 'escola'],
  ['home office', 'escritorio', 'trabalho remoto'],
];

const BY_TERM = new Map<string, string[]>();
for (const g of SYNONYM_GROUPS) for (const t of g) BY_TERM.set(t, g);

/** Retorna o termo canônico do grupo (ou o próprio termo normalizado). */
export function canonical(term: string): string {
  const n = normalizeText(term).trim();
  return BY_TERM.get(n)?.[0] ?? n;
}

/**
 * Expande a consulta com sinônimos (casando n-gramas de até 3 palavras).
 * Retorna os termos extras — a consulta original é preservada pelo chamador.
 */
export function expandSynonyms(q: string): string[] {
  const words = normalizeText(q).split(/\s+/).filter(Boolean);
  const extra = new Set<string>();
  for (let n = 3; n >= 1; n--) {
    for (let i = 0; i + n <= words.length; i++) {
      const group = BY_TERM.get(words.slice(i, i + n).join(' '));
      if (group) for (const t of group) extra.add(t);
    }
  }
  const present = new Set(words);
  return [...extra].filter((t) => !t.split(' ').every((w) => present.has(w)));
}
