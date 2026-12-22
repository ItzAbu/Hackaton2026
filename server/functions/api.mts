// Netlify Function (v2): tutte le /api/* (e i file pubblici della guida agentica) passano all'app Fastify del server, senza aprire porte (app.inject).
import type { FastifyInstance } from "fastify";

// Solo i campi del contesto Netlify che servono (niente dipendenza da @netlify/functions)
type NetlifyContext = { ip?: string };

let appPromise: Promise<FastifyInstance> | undefined;

// L'app si crea una sola volta per istanza e resta in cache tra le invocazioni
function getApp(origin: string): Promise<FastifyInstance> {
  appPromise ??= (async () => {
    // Variabili di Netlify -> nomi usati dal server, PRIMA di caricare config (import dinamico)
    process.env.DATABASE_URL ??= process.env.NETLIFY_DATABASE_URL;
    process.env.WEB_URL ??= process.env.URL ?? origin;
    process.env.NODE_ENV ??= "production";
    delete process.env.WEB_DIST; // il sito lo serve la CDN di Netlify
    const { buildApp } = await import("../src/app.js");
    const app = await buildApp();
    await app.ready();
    return app;
  })().catch((err) => {
    appPromise = undefined; // al prossimo giro si riprova
    throw err;
  });
  return appPromise;
}

export default async (req: Request, context: NetlifyContext = {}): Promise<Response> => {
  const url = new URL(req.url);
  const app = await getApp(url.origin);
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const res = await app.inject({
    method: req.method as any,
    url: url.pathname + url.search,
    headers: Object.fromEntries(req.headers),
    payload: hasBody ? Buffer.from(await req.arrayBuffer()) : undefined,
    // IP solo in memoria per il limite della demo (mai salvato, docs/dati.md)
    remoteAddress: context.ip,
  });

  const headers = new Headers();
  for (const [name, value] of Object.entries(res.headers)) {
    // lunghezza e codifica le ricalcola Netlify
    if (value === undefined || name === "content-length" || name === "transfer-encoding") continue;
    // set-cookie può essere un array: un header per valore
    for (const v of Array.isArray(value) ? value : [value]) headers.append(name, String(v));
  }
  const noBody = res.statusCode === 204 || res.statusCode === 304 || req.method === "HEAD";
  return new Response(noBody ? null : new Uint8Array(res.rawPayload), { status: res.statusCode, headers });
};

export const config = { path: ["/api/*", "/agent-manifest.json", "/links.json", "/agents/*"] };
