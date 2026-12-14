// The SPA is served by Vite's output. All API requests share the same Express routes.
// Keep runtime imports traceable even when the entry point loads TypeScript at runtime.
import 'postgres';
import 'dotenv/config';
import 'express';
import '@google/genai';
import { tsImport } from 'tsx/esm/api';
const backend = tsImport('../server.ts', import.meta.url);
export default async function handler(req, res) {
  const url = new URL(req.url, 'https://local.invalid');
  if (url.searchParams.has('route') || url.pathname === '/api/athar') {
    const route = url.searchParams.get('route') || req.query?.route;
    if (typeof route !== 'string' || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/i.test(route)) {
      res.statusCode = 404;
      return res.end();
    }
    url.searchParams.delete('route');
    req.url = '/api/' + route + url.search;
  }
  try {
    const { default: app } = await backend;
    return app(req, res);
  } catch (error) {
    console.error('ATHAR bootstrap', error?.code || 'unavailable');
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ error: 'service_unavailable' }));
  }
}
