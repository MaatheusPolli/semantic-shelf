import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import { pathToFileURL } from 'node:url';
import { createContext, type AppContext } from './context.js';
import { buscarRoute } from './routes/buscar.js';
import { healthRoute } from './routes/health.js';
import { similaresRoute } from './routes/similares.js';

export async function buildApp(ctx: AppContext, opts: { logger?: boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? false });
  await app.register(cors, { origin: true });
  buscarRoute(app, ctx);
  similaresRoute(app, ctx);
  healthRoute(app, ctx);
  app.addHook('onClose', () => ctx.close());
  return app;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const ctx = await createContext();
  const app = await buildApp(ctx, { logger: true });
  await app.listen({ port: Number(process.env.PORT ?? 3333), host: '0.0.0.0' });
}
