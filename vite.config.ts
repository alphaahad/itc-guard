import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, serve /api/explain from the same handler Vercel uses in production.
function devApi(): Plugin {
  return {
    name: 'dev-api',
    configureServer(server) {
      server.middlewares.use('/api/explain', async (req, res, next) => {
        // Only the POST endpoint; let Vite serve /api/explain.ts as a module (the deck imports its prompts).
        if (req.method !== 'POST' || (req.url && req.url !== '/' && req.url !== '')) return next();
        let raw = '';
        for await (const chunk of req) raw += chunk;
        const mod = await server.ssrLoadModule('/api/explain.ts');
        const out = await mod.handle(JSON.parse(raw || '{}'));
        res.statusCode = out.status;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify(out.json));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  return { plugins: [react(), devApi()] };
});
