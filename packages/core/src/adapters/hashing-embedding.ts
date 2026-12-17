import { createHash } from 'node:crypto';
import type { EmbeddingProvider, EmbeddingResult } from '../ports/embedding.js';

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ');
}

/**
 * Embedding local determinístico (hashing trick sobre palavras e trigramas de caracteres).
 * Sem rede e sem custo: usado em testes, CI e como fixture da avaliação.
 * Não é semântico de verdade — captura sobreposição lexical e morfológica.
 */
export class HashingEmbeddingProvider implements EmbeddingProvider {
  readonly model: string;
  readonly costPerMTokens = 0;
  readonly maxBatchSize = 256;

  constructor(readonly dimensions = 1024) {
    this.model = `hashing-${dimensions}`;
  }

  async embed(texts: string[]): Promise<EmbeddingResult> {
    let tokens = 0;
    const vectors = texts.map((t) => {
      const words = normalizeText(t).split(/\s+/).filter(Boolean);
      tokens += words.length;
      return this.vectorize(words);
    });
    return { vectors, tokens };
  }

  private vectorize(words: string[]): number[] {
    const v = new Array<number>(this.dimensions).fill(0);
    const add = (feature: string, weight: number) => {
      const h = createHash('md5').update(feature).digest();
      const idx = h.readUInt32LE(0) % this.dimensions;
      v[idx]! += (h[4]! & 1 ? 1 : -1) * weight;
    };
    for (const w of words) {
      add(`w:${w}`, 1);
      const padded = `#${w}#`;
      for (let i = 0; i + 3 <= padded.length; i++) add(`c:${padded.slice(i, i + 3)}`, 0.5);
    }
    const norm = Math.hypot(...v) || 1;
    return v.map((x) => x / norm);
  }
}
