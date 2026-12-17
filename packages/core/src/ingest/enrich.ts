import { createHash } from 'node:crypto';
import type { Product } from '../domain/product.js';

/** Incrementar sempre que a receita de buildSearchText mudar — força reindexação. */
export const RECIPE_VERSION = 1;

/** Texto enriquecido usado tanto no embedding quanto no full-text. Função pura. */
export function buildSearchText(p: Product): string {
  const attrs = Object.entries(p.attributes)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ');
  return [
    p.name,
    `Marca: ${p.brand}`,
    `Categoria: ${p.category}${p.subcategory ? ` > ${p.subcategory}` : ''}`,
    attrs && `Atributos: ${attrs}`,
    p.description,
  ]
    .filter(Boolean)
    .join('\n');
}

/** Hash da versão da receita + texto: muda se o produto OU a receita mudarem. */
export function recipeHash(searchText: string, version = RECIPE_VERSION): string {
  return createHash('sha256').update(`v${version}\n${searchText}`).digest('hex').slice(0, 16);
}

export interface EnrichedProduct {
  product: Product;
  searchText: string;
  hash: string;
}

export function enrich(p: Product): EnrichedProduct {
  const searchText = buildSearchText(p);
  return { product: p, searchText, hash: recipeHash(searchText) };
}
