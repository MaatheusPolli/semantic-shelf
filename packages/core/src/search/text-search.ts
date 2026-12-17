import { normalizeText } from '../adapters/hashing-embedding.js';

/** Stopwords PT-BR mais comuns — descartadas também pelo dicionário 'portuguese' do Postgres. */
export const STOPWORDS = new Set(
  'a o e de da do das dos em no na nos nas um uma para pra por com sem que se ao aos as os ou mais muito ate'.split(' '),
);

/** Stemmer leve (sufixos de plural/gênero) — aproxima o snowball 'portuguese' no índice em memória. */
export function stem(w: string): string {
  if (w.length <= 3) return w;
  for (const suf of ['oes', 'aes', 'ais', 'eis', 'ns', 'es', 's']) {
    if (w.endsWith(suf) && w.length - suf.length >= 3) {
      w = w.slice(0, -suf.length);
      break;
    }
  }
  if (w.length > 4 && /[ao]$/.test(w)) w = w.slice(0, -1);
  return w;
}

export function tokenize(s: string): string[] {
  return normalizeText(s)
    .split(/\s+/)
    .filter((w) => w && !STOPWORDS.has(w))
    .map(stem);
}

/** BM25 clássico — baseline full-text honesto para o índice em memória. */
export class Bm25 {
  private readonly docs = new Map<string, Map<string, number>>();
  private readonly lengths = new Map<string, number>();
  private readonly df = new Map<string, number>();
  private totalLen = 0;

  constructor(private readonly k1 = 1.2, private readonly b = 0.75) {}

  add(id: string, text: string): void {
    this.remove(id);
    const tf = new Map<string, number>();
    const toks = tokenize(text);
    for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
    this.docs.set(id, tf);
    this.lengths.set(id, toks.length);
    this.totalLen += toks.length;
    for (const t of tf.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
  }

  private remove(id: string): void {
    const tf = this.docs.get(id);
    if (!tf) return;
    for (const t of tf.keys()) this.df.set(t, this.df.get(t)! - 1);
    this.totalLen -= this.lengths.get(id)!;
    this.docs.delete(id);
    this.lengths.delete(id);
  }

  score(query: string, id: string): number {
    const tf = this.docs.get(id);
    if (!tf) return 0;
    const n = this.docs.size;
    const avg = this.totalLen / n;
    const len = this.lengths.get(id)!;
    let s = 0;
    for (const t of new Set(tokenize(query))) {
      const f = tf.get(t);
      if (!f) continue;
      const df = this.df.get(t)!;
      const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
      s += idf * ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * len) / avg)));
    }
    return s;
  }
}
