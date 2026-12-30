import { similarApi, type SearchResult } from './api';

export interface Similar {
  id: string;
  results: SearchResult[];
  error?: string;
}

/** Nunca rejeita: a falha vira mensagem para o modal exibir. */
export async function loadSimilar(id: string): Promise<Similar> {
  try {
    return { id, results: await similarApi(id) };
  } catch {
    return { id, results: [], error: 'Não foi possível carregar os similares. Tente novamente.' };
  }
}
