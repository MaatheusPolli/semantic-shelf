import type { EmbeddingProvider } from '../ports/embedding.js';

export interface BatchEmbedResult {
  vectors: number[][];
  tokens: number;
  costUsd: number;
}

/** Embeda em lotes respeitando maxBatchSize, preservando a ordem de entrada. */
export async function embedInBatches(
  provider: EmbeddingProvider,
  texts: string[],
  batchSize = provider.maxBatchSize,
): Promise<BatchEmbedResult> {
  const size = Math.max(1, Math.min(batchSize, provider.maxBatchSize));
  const vectors: number[][] = [];
  let tokens = 0;
  for (let i = 0; i < texts.length; i += size) {
    const batch = texts.slice(i, i + size);
    const res = await provider.embed(batch, 'document');
    if (res.vectors.length !== batch.length) {
      throw new Error(`Provider retornou ${res.vectors.length} vetores para ${batch.length} textos`);
    }
    vectors.push(...res.vectors);
    tokens += res.tokens;
  }
  return { vectors, tokens, costUsd: (tokens / 1_000_000) * provider.costPerMTokens };
}
