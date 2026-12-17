import { normalizeText } from '../adapters/hashing-embedding.js';
import { STOPWORDS } from './text-search.js';

/** Distância de Damerau-Levenshtein (transposição adjacente) com corte antecipado. */
export function editDistance(a: string, b: string, max = Infinity): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
  }
  return d[a.length]![b.length]!;
}

export interface Correction {
  from: string;
  to: string;
}

/**
 * Corretor baseado no vocabulário do catálogo: palavras desconhecidas são trocadas
 * pela palavra conhecida mais frequente a distância ≤ 1 (≤ 2 para palavras longas).
 */
export class SpellChecker {
  private readonly freq = new Map<string, number>();

  constructor(texts: Iterable<string> = []) {
    for (const t of texts) this.addText(t);
  }

  addText(text: string): void {
    for (const w of normalizeText(text).split(/\s+/)) {
      if (w.length >= 2) this.freq.set(w, (this.freq.get(w) ?? 0) + 1);
    }
  }

  addWords(words: Iterable<string>): void {
    for (const w of words) for (const p of normalizeText(w).split(/\s+/)) if (p) this.freq.set(p, (this.freq.get(p) ?? 0) + 1);
  }

  correctWord(word: string): string {
    const w = normalizeText(word).trim();
    if (w.length < 4 || /\d/.test(w) || STOPWORDS.has(w) || this.freq.has(w)) return w;
    const max = w.length >= 8 ? 2 : 1;
    let best = w;
    let bestDist = max + 1;
    let bestFreq = 0;
    for (const [cand, f] of this.freq) {
      const dist = editDistance(w, cand, max);
      if (dist < bestDist || (dist === bestDist && f > bestFreq)) {
        best = cand;
        bestDist = dist;
        bestFreq = f;
      }
    }
    return bestDist <= max ? best : w;
  }

  correct(q: string): { text: string; corrections: Correction[] } {
    const corrections: Correction[] = [];
    const words = normalizeText(q).split(/\s+/).filter(Boolean).map((w) => {
      const c = this.correctWord(w);
      if (c !== w) corrections.push({ from: w, to: c });
      return c;
    });
    return { text: words.join(' '), corrections };
  }
}
