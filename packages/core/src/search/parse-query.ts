import { normalizeText } from '../adapters/hashing-embedding.js';
import type { SearchFilters } from '../domain/query.js';

export interface ParsedQuery {
  /** Consulta sem os trechos que viraram filtro. */
  text: string;
  filters: SearchFilters;
  /** Atributos implícitos (ex.: tamanho 42) — usados como reforço textual, não como filtro rígido. */
  attributes: Record<string, string>;
}

// decimais chegam como "2p5" (ver preNormalize), pois normalizeText remove pontuação
const NUM = String.raw`(?:reais\s+)?(\d+(?:p\d+)?)\s*(mil|k)?`;
const CURRENCY = String.raw`(?:\s*(?:reais|real|rs))?`;

/** "1.500" → "1500"; "2,5" → "2p5"; "R$" → "reais". */
function preNormalize(q: string): string {
  return q
    .replace(/(\d)\.(\d{3})\b/g, '$1$2')
    .replace(/(\d)[.,](\d)/g, '$1p$2')
    .replace(/r\$/gi, ' reais ');
}

function toNumber(n: string, mult?: string): number {
  const v = Number(n.replace('p', '.'));
  return mult ? v * 1000 : v;
}

/**
 * Extrai filtros implícitos da consulta em linguagem natural:
 * "notebook até 3 mil" → maxPrice 3000; "tênis nike 42" → brand Nike, tamanho 42.
 */
export function parseQuery(q: string, knownBrands: string[] = []): ParsedQuery {
  let text = ` ${normalizeText(preNormalize(q))} `;
  const filters: SearchFilters = {};
  const attributes: Record<string, string> = {};
  const cut = (re: RegExp, fn: (m: RegExpMatchArray) => void) => {
    const m = text.match(re);
    if (m) {
      fn(m);
      text = text.replace(m[0], ' ');
    }
  };

  cut(new RegExp(String.raw`\s(?:entre|de)\s+${NUM}${CURRENCY}\s+(?:e|a|ate)\s+${NUM}${CURRENCY}\s`), (m) => {
    filters.minPrice = toNumber(m[1]!, m[2]);
    filters.maxPrice = toNumber(m[3]!, m[4]);
  });
  cut(new RegExp(String.raw`\s(?:ate|abaixo de|menos de|no maximo|max)\s+${NUM}${CURRENCY}\s`), (m) => {
    filters.maxPrice = toNumber(m[1]!, m[2]);
  });
  cut(new RegExp(String.raw`\s(?:acima de|mais de|a partir de|minimo|no minimo)\s+${NUM}${CURRENCY}\s`), (m) => {
    filters.minPrice = toNumber(m[1]!, m[2]);
  });
  cut(/\s(?:em estoque|disponivel|disponiveis|pronta entrega)\s/, () => {
    filters.inStock = true;
  });

  const normBrands = knownBrands.map((b) => ({ brand: b, norm: normalizeText(b).trim().replace(/\s+/g, ' ') }));
  for (const { brand, norm } of normBrands.sort((a, b) => b.norm.length - a.norm.length)) {
    const re = new RegExp(String.raw`\s${norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\s`);
    if (re.test(text)) {
      (filters.brands ??= []).push(brand);
      text = text.replace(re, ' ');
    }
  }

  cut(/\s(?:tamanho|tam|numero|n)\s*(\d{2}|pp|p|m|g|gg)\s/, (m) => {
    attributes.tamanho = m[1]!.toUpperCase();
  });
  cut(/\s(3[3-9]|4[0-6])\s/, (m) => {
    attributes.tamanho ??= m[1]!;
  });

  // decimais que não viraram filtro ("tela 15.6") voltam ao formato de normalizeText
  text = text.replace(/(\d)p(\d)/g, '$1 $2');
  return { text: text.replace(/\s+/g, ' ').trim(), filters, attributes };
}
