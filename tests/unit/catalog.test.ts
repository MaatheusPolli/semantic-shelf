import { describe, expect, it } from 'vitest';
import { generateCatalog } from '../../packages/core/src/index.js';

describe('generateCatalog', () => {
  it('é determinístico para a mesma seed', () => {
    expect(generateCatalog(50, 7)).toEqual(generateCatalog(50, 7));
  });

  it('seeds diferentes geram catálogos diferentes', () => {
    expect(generateCatalog(50, 1)).not.toEqual(generateCatalog(50, 2));
  });

  it('gera ids únicos, preços positivos e descrição', () => {
    const c = generateCatalog(500);
    expect(new Set(c.map((p) => p.id)).size).toBe(500);
    expect(c.every((p) => p.price > 0 && p.description.length > 0)).toBe(true);
  });
});
