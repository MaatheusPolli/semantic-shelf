export interface EmbeddingResult {
  vectors: number[][];
  tokens: number;
}

export interface EmbeddingProvider {
  /** Identificador versionado do modelo (ex.: "voyage-3"). */
  readonly model: string;
  readonly dimensions: number;
  /** Custo em USD por 1M de tokens — usado para registrar custo por ingestão. */
  readonly costPerMTokens: number;
  readonly maxBatchSize: number;
  embed(texts: string[], kind: 'document' | 'query'): Promise<EmbeddingResult>;
}
