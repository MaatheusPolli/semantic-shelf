import { describe, expect, it } from 'vitest';
import { rrf } from '../../packages/core/src/index.js';

describe('rrf', () => {
  it('bate com o cálculo à mão (k=60)', () => {
    const fused = rrf({
      vector: [{ id: 'A', score: 0.9 }, { id: 'B', score: 0.8 }, { id: 'C', score: 0.7 }],
      text: [{ id: 'C', score: 5 }, { id: 'A', score: 3 }],
    });
    // A: 1/61 + 1/62 ; C: 1/63 + 1/61 ; B: 1/62
    expect(fused.map((f) => f.id)).toEqual(['A', 'C', 'B']);
    expect(fused[0]!.rrf).toBeCloseTo(1 / 61 + 1 / 62, 12);
    expect(fused[1]!.rrf).toBeCloseTo(1 / 63 + 1 / 61, 12);
    expect(fused[2]!.rrf).toBeCloseTo(1 / 62, 12);
    expect(fused[1]!.ranks).toEqual({ vector: 3, text: 1 });
    expect(fused[1]!.scores).toEqual({ vector: 0.7, text: 5 });
  });

  it('respeita k customizado e listas vazias', () => {
    expect(rrf({ a: [{ id: 'X', score: 1 }] }, 0)[0]!.rrf).toBe(1);
    expect(rrf({})).toEqual([]);
  });
});
