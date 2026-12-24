// Prova in rete, spenta di base: quante reti dell'elenco ufficiale carica il nostro motore. Solo GET di file pubblici.
// Uso: cd web && ELENCO=1 npx vitest run src/agentic/elenco.test.ts
import { expect, it } from "vitest";
import { EXAMPLE_NETWORK } from "../guide/GuidePage";
import { createPeerLoader } from "./peers";
import type { AgenticError } from "./types";

const LIST = "https://raw.githubusercontent.com/cognizant-ai-labs/agentic-web/main/docs/agentic_websites.md";
const { ELENCO } = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;

it.skipIf(!ELENCO)("carica almeno il 95% delle reti leggibili dell'elenco ufficiale", async () => {
  const list = await (await fetch(LIST)).text();
  const urls = [...list.matchAll(/^\|\s*http.*\]\((https:[^)\s]+)\)\s*\|?\s*$/gm)].map((m) => m[1].replace(/\.(network\.json|hocon)$/, ""));
  // L'esempio della guida porta la versione nell'indirizzo: qui si vede se è cambiata
  expect(urls[0]).toBe(EXAMPLE_NETWORK);

  const errors: string[] = [];
  let bridges = 0;
  const queue = [...new Set(urls)];
  const total = queue.length;
  const worker = async () => {
    for (let url; (url = queue.shift()); ) {
      const loader = createPeerLoader({ consent: { ensure: async () => {} }, onTrace: () => {} });
      await loader.load(url).then(
        (net) => { if (net.bridge) bridges++; },
        (e: AgenticError) => errors.push(`${e.code}: ${e.message}`),
      );
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  // Non leggibili: sito spento, manifest o rete che mancano o non sono JSON
  const refused = errors.filter((e) => e.startsWith("INVALID_NETWORK") && !e.includes("JSON non valido"));
  const loaded = total - errors.length;
  console.log(`caricate ${loaded} su ${loaded + refused.length} leggibili (${total} in elenco), ${bridges} con un ponte`);
  expect(loaded / (loaded + refused.length)).toBeGreaterThanOrEqual(0.95);
}, 600_000);
