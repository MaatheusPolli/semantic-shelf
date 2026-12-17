import { describe, expect, it } from 'vitest';
import { dcg, mean, ndcgAtK, percentile, recallAtK, reciprocalRank } from '../../packages/core/src/index.js';

const J = new Map([['a', 3], ['b', 2], ['c', 0], ['d', 1]]);

describe('ndcg (calculado à mão)', () => {
  it('dcg: rel [3,2,0] = 7/1 + 3/log2(3) + 0', () => {
    expect(dcg([3, 2, 0], 10)).toBeCloseTo(7 + 3 / Math.log2(3), 10);
  });

  it('ranking ideal = 1', () => {
    expect(ndcgAtK(['a', 'b', 'd', 'c'], J)).toBeCloseTo(1, 10);
  });

  it('ranking [c, b, a] em k=3', () => {
    // DCG = 0 + 3/log2(3) + 7/2 ; IDCG@3 = 7 + 3/log2(3) + 1/2
    const expected = (3 / Math.log2(3) + 7 / 2) / (7 + 3 / Math.log2(3) + 1 / 2);
    expect(ndcgAtK(['c', 'b', 'a'], J, 3)).toBeCloseTo(expected, 10);
  });

  it('ideal considera relevantes não retornados; sem relevantes → 0', () => {
    expect(ndcgAtK(['a'], J)).toBeLessThan(1);
    expect(ndcgAtK(['x'], new Map([['x', 0]]))).toBe(0);
  });
});

describe('MRR e recall', () => {
  it('reciprocal rank usa o primeiro com rel ≥ 2', () => {
    expect(reciprocalRank(['c', 'd', 'b'], J)).toBeCloseTo(1 / 3);
    expect(reciprocalRank(['c', 'd'], J)).toBe(0);
  });

  it('recall@k', () => {
    expect(recallAtK(['a', 'c'], J, 20)).toBe(0.5);
    expect(recallAtK(['c', 'a', 'b'], J, 2)).toBe(0.5);
    expect(recallAtK(['a'], new Map([['a', 1]]))).toBe(0);
  });

  it('mean e percentile', () => {
    expect(mean([1, 2, 3])).toBe(2);
    expect(mean([])).toBe(0);
    expect(percentile([5, 1, 3, 2, 4], 50)).toBe(3);
    expect(percentile(Array.from({ length: 100 }, (_, i) => i + 1), 95)).toBe(95);
    expect(percentile([], 95)).toBe(0);
  });
});
