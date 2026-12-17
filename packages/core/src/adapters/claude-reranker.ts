import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import type { Product } from '../domain/product.js';
import type { RerankScore, Reranker } from '../ports/reranker.js';

const RerankOutput = z.object({
  ranking: z.array(
    z.object({
      id: z.string(),
      score: z.number().describe('0 = irrelevante, 1 = marginal, 2 = relevante, 3 = perfeito'),
    }),
  ),
});

const SYSTEM = `Você avalia a relevância de produtos de e-commerce para uma consulta de busca em português.
Para CADA produto recebido, atribua uma nota de 0 a 3:
3 = atende exatamente à intenção (tipo de produto, uso, atributos e restrições pedidas);
2 = mesmo tipo de produto, mas algum atributo pedido não confere;
1 = relacionado, mas não é o que o cliente procura;
0 = irrelevante.
Considere sinônimos e a intenção de uso (ex.: "pra academia" → roupas/calçados de treino). Não invente produtos.`;

type ParseClient = Pick<Anthropic, 'messages'>;

/** Reranker por LLM usando structured outputs — a resposta sempre valida contra o schema. */
export class ClaudeReranker implements Reranker {
  readonly name: string;

  constructor(
    private readonly client: ParseClient = new Anthropic(),
    readonly model = 'claude-opus-5',
  ) {
    this.name = `claude:${model}`;
  }

  async rerank(query: string, products: Product[]): Promise<RerankScore[]> {
    if (products.length === 0) return [];
    const catalog = products
      .map((p) => {
        const attrs = Object.entries(p.attributes).map(([k, v]) => `${k}=${v}`).join(', ');
        return `- id=${p.id} | ${p.name} | ${p.category}${p.subcategory ? ` > ${p.subcategory}` : ''} | R$ ${p.price.toFixed(2)} | ${attrs}`;
      })
      .join('\n');

    const response = await this.client.messages.parse({
      model: this.model,
      max_tokens: 4000,
      output_config: { effort: 'low', format: zodOutputFormat(RerankOutput) },
      system: SYSTEM,
      messages: [{ role: 'user', content: `Consulta: "${query}"\n\nProdutos:\n${catalog}` }],
    });
    if (response.stop_reason === 'refusal' || !response.parsed_output) {
      throw new Error(`Rerank sem saída válida (stop_reason=${response.stop_reason})`);
    }

    const known = new Set(products.map((p) => p.id));
    const scores = new Map<string, number>();
    for (const r of response.parsed_output.ranking) {
      if (known.has(r.id)) scores.set(r.id, Math.max(0, Math.min(3, r.score)));
    }
    // produtos omitidos pelo modelo recebem 0 em vez de sumirem do resultado
    return products.map((p) => ({ id: p.id, score: scores.get(p.id) ?? 0 }));
  }
}
