import { defineConfig, type Plugin } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import react from "@vitejs/plugin-react";
import { WebSocket, WebSocketServer } from "ws";

/**
 * Relay di sviluppo per il joystick a due telefoni: /api/pad?code=XXXX&role=game|pad.
 * Solo sviluppo, nessun dato salvato. Gli altri upgrade (HMR di Vite) non si toccano.
 */
const MAX_MSG_BYTES = 256;
const MAX_MSG_PER_SEC = 60;

interface PadSocket extends WebSocket {
  windowStart?: number;
  hits?: number;
}
type Room = { game?: PadSocket; pad?: PadSocket };

function padRelay(): Plugin {
  return {
    name: "pad-relay",
    apply: "serve",
    configureServer(server) {
      const wss = new WebSocketServer({ noServer: true });
      const rooms = new Map<string, Room>();

      const send = (ws: WebSocket | undefined, msg: unknown) => {
        if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
      };

      const join = (code: string, role: "game" | "pad", ws: PadSocket) => {
        const room: Room = rooms.get(code) ?? {};
        rooms.set(code, room);
        // un secondo collegamento con lo stesso ruolo sostituisce il vecchio
        const old = room[role];
        if (old && old !== ws) old.close(1000, "replaced");
        room[role] = ws;
        const other = role === "game" ? room.pad : room.game;
        send(ws, { t: "peer", connected: !!other });
        send(other, { t: "peer", connected: true });

        ws.on("message", (data) => {
          const now = Date.now();
          if (!ws.windowStart || now - ws.windowStart >= 1000) {
            ws.windowStart = now;
            ws.hits = 0;
          }
          ws.hits = (ws.hits ?? 0) + 1;
          if (ws.hits > MAX_MSG_PER_SEC) return; // oltre il limite si scarta
          const text = data.toString();
          if (Buffer.byteLength(text) > MAX_MSG_BYTES) return;
          // i messaggi "peer" li genera solo il relay
          if (text.includes('"t":"peer"') || text.includes('"t": "peer"')) return;
          const dest = role === "game" ? room.pad : room.game;
          if (dest?.readyState === WebSocket.OPEN) dest.send(text);
        });

        ws.on("close", () => {
          if (room[role] === ws) {
            delete room[role];
            const left = role === "game" ? room.pad : room.game;
            send(left, { t: "peer", connected: false });
          }
          if (!room.game && !room.pad) rooms.delete(code);
        });
      };

      server.httpServer?.on("upgrade", (req, socket, head) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        if (url.pathname !== "/api/pad") return;
        const code = url.searchParams.get("code") ?? "";
        const role = url.searchParams.get("role");
        if (!/^\d{4}$/.test(code) || (role !== "game" && role !== "pad")) {
          socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
          socket.destroy();
          return;
        }
        wss.handleUpgrade(req, socket, head, (ws) => join(code, role, ws));
      });
    },
  };
}

// Il server Fastify gira sulla 3000; in sviluppo /api passa da qui.
// `npm run dev:lan`: HTTPS (certificato autofirmato) e raggiungibile dalla rete locale/hotspot,
// necessario per giroscopio e VR sui telefoni. `npm run dev` resta in http su localhost.
export default defineConfig(({ mode }) => ({
  plugins: [react(), padRelay(), ...(mode === "lan" ? [basicSsl()] : [])],
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:3000" },
    // Su Windows alcune scritture (editor, agenti) non arrivano al watcher e Vite serve moduli vecchi:
    // il polling controlla i file a intervalli e li ricarica sempre.
    watch: { usePolling: true, interval: 300 },
  },
}));
