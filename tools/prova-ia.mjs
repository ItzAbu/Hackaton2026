#!/usr/bin/env node
// Prova della chiave dell'IA del sito (docs/deploy.md): una richiesta vera, con ragionamento e schema JSON, dalla stessa strada della guida.
// Uso, dalla cartella server/: npx tsx ../tools/prova-ia.mjs. La chiave si legge da server/.env e non si stampa mai.
import { buildApp } from "../server/src/app.ts";
import { config } from "../server/src/config.ts";

const { llmBaseUrl, llmApiKey, llmModel, llmReasoning, llmReasoningRooms } = config.agentic;
const HELP = {
  400: "Richiesta non accettata. Con GPT-5 mini serve AGENTIC_LLM_REASONING=minimal; con un modello che non ragiona va lasciata vuota.",
  401: "Chiave rifiutata. Copiala di nuovo dalla pagina \"Chiavi ed endpoint\" della stessa risorsa.",
  403: "Accesso negato: controlla le regole di rete della risorsa.",
  404: "Indirizzo o deployment sbagliato. L'indirizzo finisce con /openai/v1 e AGENTIC_LLM_MODEL è il nome del deployment.",
  429: "Troppe richieste, o quota del deployment troppo bassa.",
};

async function main() {
  if (llmBaseUrl === "mock") return "AGENTIC_LLM_BASE_URL è \"mock\": è il modello finto, non c'è niente da provare.";
  if (!llmBaseUrl || !llmApiKey || !llmModel) return "In server/.env mancano AGENTIC_LLM_BASE_URL, AGENTIC_LLM_API_KEY o AGENTIC_LLM_MODEL.";
  if (!URL.canParse(llmBaseUrl)) return "AGENTIC_LLM_BASE_URL non è un indirizzo valido.";
  console.log(`Provo ${new URL(llmBaseUrl).hostname}, modello "${llmModel}", ragionamento: ${llmReasoning ? `${llmReasoning} per la guida, ${llmReasoningRooms} per le stanze` : "no"}`);

  const app = await buildApp({ logger: false });
  const start = Date.now();
  const res = await app.inject({
    method: "POST",
    url: "/api/agentic/llm/chat/completions",
    payload: {
      messages: [{ role: "user", content: "Quanto fa 17 + 25? Rispondi con il JSON." }],
      response_format: {
        type: "json_schema",
        json_schema: { name: "prova", strict: true, schema: { type: "object", properties: { result: { type: "integer" } }, required: ["result"], additionalProperties: false } },
      },
    },
  });
  await app.close();
  const body = res.json();
  if (res.statusCode !== 200) return `${body.message}. ${HELP[/ha risposto (\d+)/.exec(body.message)?.[1]] ?? ""}`;

  const text = body.choices?.[0]?.message?.content ?? "";
  if (text.replace(/\s/g, "") !== '{"result":42}') return `Il modello risponde, ma non con il JSON atteso: ${text.slice(0, 200) || "risposta vuota"}`;
  console.log(`Tutto a posto: risposta giusta in ${((Date.now() - start) / 1000).toFixed(1)} secondi, ${body.usage?.total_tokens ?? "?"} token.`);
}

const problem = await main();
if (problem) console.error(problem);
process.exit(problem ? 1 : 0); // il client del database terrebbe aperto il processo
