import type { SearchFilters } from '../domain/query.js';
import { parseQuery } from './parse-query.js';
import { SpellChecker, type Correction } from './spellcheck.js';
import { expandSynonyms } from './synonyms.js';

export interface QueryUnderstanding {
  spell: SpellChecker;
  brands: string[];
}

export interface InterpretedQuery {
  original: string;
  /** Consulta corrigida, sem os trechos convertidos em filtro — vai para o embedding. */
  text: string;
  /** Texto + sinônimos + atributos implícitos — vai para o full-text. */
  expanded: string;
  filters: SearchFilters;
  corrections: Correction[];
  synonyms: string[];
  attributes: Record<string, string>;
}

/** Cria o entendimento de consulta a partir do catálogo (vocabulário + marcas). */
export function buildUnderstanding(texts: Iterable<string>, brands: Iterable<string>): QueryUnderstanding {
  const spell = new SpellChecker(texts);
  const brandList = [...new Set(brands)];
  spell.addWords(brandList);
  return { spell, brands: brandList };
}

export function interpretQuery(u: QueryUnderstanding, q: string, explicit: SearchFilters = {}): InterpretedQuery {
  const { text: corrected, corrections } = u.spell.correct(q);
  const parsed = parseQuery(corrected, u.brands);
  const synonyms = expandSynonyms(parsed.text);
  const attrText = Object.entries(parsed.attributes).map(([k, v]) => `${k} ${v}`);
  // filtros explícitos (UI/API) prevalecem sobre os inferidos do texto
  const filters: SearchFilters = { ...parsed.filters };
  for (const [k, v] of Object.entries(explicit)) if (v !== undefined) (filters as Record<string, unknown>)[k] = v;
  return {
    original: q,
    text: [parsed.text, ...attrText].join(' ').trim(),
    expanded: [parsed.text, ...synonyms, ...attrText].join(' ').trim(),
    filters,
    corrections,
    synonyms,
    attributes: parsed.attributes,
  };
}
