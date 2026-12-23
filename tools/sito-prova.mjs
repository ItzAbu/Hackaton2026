#!/usr/bin/env node
// Secondo sito di prova (docs/agentic-web.md): file di tools/sito-prova/ su due origini, router finto, registro richieste.
// Uso: node tools/sito-prova.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "sito-prova");
const PORTS = {
  peer: Number(process.env.PEER_PORT ?? 4180),
  denied: Number(process.env.DENIED_PORT ?? 4181),
  router: Number(process.env.ROUTER_PORT ?? 4182),
};
const TYPES = { ".json": "application/json; charset=utf-8", ".md": "text/markdown; charset=utf-8" };
const REPLY = "[test-router] ok";
let log = [];

function send(res, status, body = "", type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type }).end(body);
}

function router(req, res, route, body) {
  if (req.method !== "POST" || route !== "/v1/chat/completions") return send(res, 404, "not found");
  let stream;
  try {
    stream = JSON.parse(body).stream === true;
  } catch {
    return send(res, 400, "invalid JSON");
  }
  const base = { id: "chatcmpl-test", created: 0, model: "fake" };
  if (!stream) {
    const choices = [{ index: 0, message: { role: "assistant", content: REPLY }, finish_reason: "stop" }];
    return send(res, 200, JSON.stringify({ ...base, object: "chat.completion", choices }), TYPES[".json"]);
  }
  const chunk = (delta, finish_reason = null) =>
    `data: ${JSON.stringify({ ...base, object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
  send(res, 200, chunk({ role: "assistant", content: REPLY }) + chunk({}, "stop") + "data: [DONE]\n\n", "text/event-stream; charset=utf-8");
}

async function site(req, res, route) {
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "method not allowed");
  let file;
  try {
    file = path.join(ROOT, decodeURIComponent(route));
  } catch {
    return send(res, 400, "bad path");
  }
  if (!file.startsWith(ROOT + path.sep)) return send(res, 404, "not found");
  try {
    // readFile su una cartella fallisce: niente elenco dei file
    send(res, 200, await readFile(file), TYPES[path.extname(file)]);
  } catch {
    send(res, 404, "not found");
  }
}

function handle(port, isRouter) {
  return (req, res) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      if (size < 65536) chunks.push(c);
      size += c.length;
    });
    req.on("end", () => {
      const body = Buffer.concat(chunks);
      const route = req.url.split("?")[0];
      res.setHeader("Access-Control-Allow-Origin", "*");
      if (route === "/__log") {
        if (req.method === "DELETE") log = [];
        if (req.method !== "OPTIONS") return send(res, 200, JSON.stringify(log), TYPES[".json"]);
      } else {
        // shortcut: registro senza limite di voci, basta per prove brevi
        log.push({ port, method: req.method, path: req.url, headers: req.headers, body: body.subarray(0, 4096).toString("utf8") });
      }
      if (req.method === "OPTIONS") {
        // "*" non copre Authorization: si rimandano gli header richiesti
        res.writeHead(204, {
          "Access-Control-Allow-Methods": "GET, HEAD, POST, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": req.headers["access-control-request-headers"] ?? "Content-Type, Authorization",
        });
        return res.end();
      }
      if (isRouter) return router(req, res, route, body.toString("utf8"));
      return site(req, res, route);
    });
  };
}

for (const [role, port] of Object.entries(PORTS)) {
  createServer(handle(port, role === "router")).listen(port, "127.0.0.1", () => console.log(`${role}: http://localhost:${port}`));
}
// Ctrl+C: Node chiude il processo e libera le porte
