import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadSimilar } from '../../apps/web/src/similar.js';

const respond = (fn: () => Promise<Response>) => vi.stubGlobal('fetch', vi.fn(fn));

afterEach(() => vi.unstubAllGlobals());

describe('loadSimilar (front)', () => {
  it('devolve os resultados', async () => {
    respond(async () => new Response(JSON.stringify({ results: [] })));
    expect(await loadSimilar('P1')).toEqual({ id: 'P1', results: [] });
  });

  it.each([
    ['erro HTTP', async () => new Response('x', { status: 500 })],
    ['falha de rede', async () => { throw new TypeError('Failed to fetch'); }],
    ['resposta que não é JSON', async () => new Response('<html>')],
  ])('não rejeita em %s: devolve mensagem para exibir', async (_name, fn) => {
    respond(fn);
    expect(await loadSimilar('P1')).toEqual({
      id: 'P1', results: [], error: 'Não foi possível carregar os similares. Tente novamente.',
    });
  });
});
