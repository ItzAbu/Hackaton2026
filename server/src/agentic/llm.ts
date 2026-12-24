// Router predefinito (docs/agentic-web.md): chiave del sito, limiti per IP e budget giornaliero
import { PassThrough } from "node:stream";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { config } from "../config.js";
import { AppError, parse } from "../middleware/errors.js";
import { clientIp, ipLimit } from "../middleware/rate-limit.js";
import { BODY_LIMIT, callUpstream, chatSchema, forReasoning, readJson } from "./upstream.js";

const DAY = 86_400_000;
/** Una stanza intera, chiesta con lo schema, non entra nel limite normale di risposta */
const ROOM_MAX_TOKENS = 4096;
/** Il ragionamento si paga e conta nel limite della risposta: senza questo margine la risposta arriva vuota o a metà */
const REASONING_TOKENS = { minimal: 1024, low: 4096, medium: 8192, high: 16384 };

const newDay = (day: number) => ({ day, requests: 0, tokens: 0, byIp: new Map<string, number>() });

const sseHeaders = (reply: FastifyReply) => reply.header("Content-Type", "text/event-stream; charset=utf-8").header("Cache-Control", "no-cache");

export const llmRoutes: FastifyPluginAsync = async (app) => {
  const perMinute = ipLimit(20, 60_000);
  const perDay = ipLimit(200, DAY);

  // shortcut: budget in memoria, su Netlify vale per istanza; spostarlo su un servizio condiviso se la spesa conta
  let budget = newDay(0);
  const today = () => {
    const day = Math.floor(Date.now() / DAY); // cambia a mezzanotte UTC
    return day === budget.day ? budget : (budget = newDay(day));
  };

  /** Prenota i token stimati prima di chiamare. Si correggono con quelli veri; se non si sanno resta la stima */
  const reserve = (req: FastifyRequest, body: object, maxTokens: number) => {
    const used = today();
    const ip = clientIp(req);
    const perIp = Number(process.env.AGENTIC_LLM_DAILY_TOKENS_PER_IP) || 200_000;
    const estimate = Math.ceil(Buffer.byteLength(JSON.stringify(body)) / 4) + maxTokens;
    const add = (tokens: number) => {
      used.tokens += tokens;
      used.byIp.set(ip, (used.byIp.get(ip) ?? 0) + tokens);
    };
    if (
      used.requests >= config.agentic.dailyRequests ||
      used.tokens + estimate > config.agentic.dailyTokens ||
      (used.byIp.get(ip) ?? 0) + estimate > perIp
    ) {
      const retry = Math.ceil((DAY - (Date.now() % DAY)) / 1000);
      throw new AppError(429, "budget_exhausted", "La guida ha finito le richieste di oggi, riprova domani", { "Retry-After": String(retry) });
    }
    used.requests++;
    add(estimate);
    return (tokens: unknown) => {
      if (typeof tokens === "number" && tokens >= 0) add(tokens - estimate);
    };
  };

  // La lettura dal fornitore va fino in fondo anche se il visitatore chiude: così i token si contano sempre
  async function relay(source: ReadableStream<Uint8Array>, out: PassThrough, settle: (tokens: unknown) => void) {
    const decoder = new TextDecoder();
    let pending = "";
    let tokens: unknown;
    try {
      for await (const chunk of source) {
        if (!out.destroyed) out.write(chunk);
        const lines = (pending + decoder.decode(chunk, { stream: true })).split("\n");
        pending = lines.pop()!;
        for (const line of lines) {
          if (!line.startsWith("data:") || !line.includes('"total_tokens"')) continue;
          try {
            tokens = JSON.parse(line.slice(5)).usage?.total_tokens || tokens;
          } catch {
            // riga non JSON: passa così com'è
          }
        }
      }
      out.end();
    } catch {
      out.destroy(new Error("upstream stream interrotto"));
    } finally {
      settle(tokens);
    }
  }

  app.post(
    "/llm/chat/completions",
    {
      bodyLimit: BODY_LIMIT,
      onRequest: async (req) => {
        perMinute(req);
        perDay(req);
      },
    },
    async (req, reply) => {
      const { llmBaseUrl, llmApiKey, llmModel, llmMaxTokens, llmReasoning, llmReasoningRooms } = config.agentic;
      const mock = llmBaseUrl === "mock";
      if (!mock && !(llmBaseUrl && llmApiKey && llmModel)) {
        throw new AppError(503, "llm_not_configured", "Il modello della guida non è configurato");
      }
      const input = parse(chatSchema, req.body);

      if (mock) {
        const answer = mockAnswer(input);
        if (!input.stream) return answer;
        return sseHeaders(reply).send(mockStream(answer));
      }

      // Chiunque può mandare uno schema: per questo la stima e i tetti al giorno contano anche questi token
      const limit = input.response_format ? Math.max(llmMaxTokens, ROOM_MAX_TOKENS) : llmMaxTokens;
      const effort = llmReasoning && input.response_format ? llmReasoningRooms : llmReasoning;
      const maxTokens = Math.min(input.max_tokens ?? limit, limit) + (effort ? REASONING_TOKENS[effort] : 0);
      const plain = {
        ...input,
        model: llmModel,
        max_tokens: maxTokens,
        ...(input.stream && { stream_options: { include_usage: true } }),
      };
      const body = effort ? { ...forReasoning(plain), reasoning_effort: effort } : plain;
      const settle = reserve(req, body, maxTokens);
      const res = await callUpstream(llmBaseUrl, llmApiKey, body).catch((err) => {
        // Rifiutata: nessun token. A tempo scaduto il fornitore può averli già spesi: resta la stima
        if (err.code !== "upstream_timeout") settle(0);
        throw err;
      });
      if (!input.stream) {
        const json = await readJson(res);
        settle(json?.usage?.total_tokens || undefined);
        return json;
      }
      const out = new PassThrough();
      void relay(res.body!, out, settle);
      return sseHeaders(reply).send(out);
    },
  );
};

// Modello finto e deterministico (AGENTIC_LLM_BASE_URL=mock): solo sviluppo e test
const textOf = (content: unknown): string =>
  typeof content === "string" ? content : Array.isArray(content) ? content.map((part: any) => part?.text ?? "").join("") : "";

function mockAnswer({ messages, tools }: { messages: any[]; tools?: any[] }) {
  const last = messages[messages.length - 1];
  let message: Record<string, unknown>;
  if (last.role === "tool") {
    const results: any[] = [];
    for (let i = messages.length - 1; messages[i]?.role === "tool"; i--) results.unshift(messages[i]);
    message = { role: "assistant", content: "[mock] " + results.map((m) => textOf(m.content)).join("\n").slice(0, 600) };
  } else {
    const text = textOf([...messages].reverse().find((m) => m.role === "user")?.content);
    // Strumento nominato nel testo, altrimenti il primo
    const tool = (tools?.find((t) => typeof t?.function?.name === "string" && text.includes(t.function.name)) ?? tools?.[0])?.function;
    if (last.role === "user" && tool) {
      let json: Record<string, unknown> | undefined;
      try {
        const value = JSON.parse(text);
        if (value && typeof value === "object" && !Array.isArray(value)) json = value;
      } catch {
        // testo libero
      }
      const lower = text.toLowerCase();
      let textUsed = false;
      const args = Object.fromEntries(
        (tool.parameters?.required ?? []).map((name: string) => {
          const field = tool.parameters?.properties?.[name];
          if (json && name in json) return [name, json[name]];
          if (Array.isArray(field?.enum)) {
            return [name, field.enum.find((v: unknown) => typeof v === "string" && lower.includes(v.toLowerCase())) ?? field.enum[0]];
          }
          if (!textUsed && field?.type === "string") {
            textUsed = true;
            return [name, text];
          }
          return [name, 1];
        }),
      );
      const call = { id: `call_mock_${messages.length}`, type: "function", function: { name: tool.name, arguments: JSON.stringify(args) } };
      message = { role: "assistant", content: null, tool_calls: [call] };
    } else {
      message = { role: "assistant", content: "[mock] " + text };
    }
  }
  return {
    id: "mock",
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model: "mock",
    choices: [{ index: 0, message, finish_reason: message.tool_calls ? "tool_calls" : "stop" }],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
  };
}

function mockStream({ choices: [{ message, finish_reason }], usage, ...head }: ReturnType<typeof mockAnswer>) {
  const calls = message.tool_calls as object[] | undefined;
  const delta = calls ? { ...message, tool_calls: calls.map((call, index) => ({ index, ...call })) } : message;
  const events = [
    { choices: [{ index: 0, delta, finish_reason: null }] },
    { choices: [{ index: 0, delta: {}, finish_reason }] },
    { choices: [], usage },
  ];
  return events.map((e) => `data: ${JSON.stringify({ ...head, object: "chat.completion.chunk", ...e })}\n\n`).join("") + "data: [DONE]\n\n";
}
