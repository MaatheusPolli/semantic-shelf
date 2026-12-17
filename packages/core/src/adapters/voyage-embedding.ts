import type { EmbeddingProvider, EmbeddingResult } from '../ports/embedding.js';

/** Adapter para a API da Voyage AI (voyage-3, 1024 dimensões, multilíngue). */
export class VoyageEmbeddingProvider implements EmbeddingProvider {
  readonly dimensions = 1024;
  readonly costPerMTokens = 0.06;
  readonly maxBatchSize = 128;

  constructor(
    private readonly apiKey: string,
    readonly model = 'voyage-3',
    private readonly fetchFn: typeof fetch = fetch,
  ) {}

  async embed(texts: string[], kind: 'document' | 'query'): Promise<EmbeddingResult> {
    const res = await this.fetchFn('https://api.voyageai.com/v1/embeddings', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ input: texts, model: this.model, input_type: kind }),
    });
    if (!res.ok) throw new Error(`Voyage ${res.status}: ${await res.text()}`);
    const body = (await res.json()) as {
      data: { embedding: number[]; index: number }[];
      usage: { total_tokens: number };
    };
    const vectors = [...body.data].sort((a, b) => a.index - b.index).map((d) => d.embedding);
    return { vectors, tokens: body.usage.total_tokens };
  }
}
