import { isPadCode, parsePadMsg, type PadMsg, type PadRole } from "./padProtocol";

export type PadLinkStatus = "connecting" | "open" | "closed";

export interface PadLink {
  send(msg: PadMsg): void;
  close(): void;
}

/**
 * Collegamento al relay `/api/pad` (in sviluppo lo serve il plugin in web/vite.config.ts, poi il server).
 * Si riconnette da solo (1 s, 2 s, poi ogni 4 s) e manda un battito ogni 5 s. I messaggi non validi si scartano.
 */
export function connectPad(
  code: string,
  role: PadRole,
  onMsg: (m: PadMsg) => void,
  onStatus: (s: PadLinkStatus) => void,
): PadLink {
  if (!isPadCode(code)) throw new Error("codice non valido");
  let ws: WebSocket | null = null;
  let closed = false;
  let tries = 0;
  let retry: number | undefined;
  const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/pad?code=${code}&role=${role}`;
  const beat = window.setInterval(() => {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: "ping" }));
  }, 5000);

  const open = () => {
    if (closed) return;
    onStatus("connecting");
    ws = new WebSocket(url);
    ws.onopen = () => {
      tries = 0;
      onStatus("open");
    };
    ws.onmessage = (e) => {
      const m = parsePadMsg(e.data);
      if (m && m.t !== "ping") onMsg(m);
    };
    ws.onclose = () => {
      ws = null;
      if (closed) return;
      onStatus("closed");
      retry = window.setTimeout(open, [1000, 2000][tries++] ?? 4000);
    };
  };
  open();

  return {
    send(msg) {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
    },
    close() {
      closed = true;
      window.clearInterval(beat);
      window.clearTimeout(retry);
      ws?.close();
      onStatus("closed");
    },
  };
}
