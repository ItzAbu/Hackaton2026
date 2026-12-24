import { defineConfig } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";
import react from "@vitejs/plugin-react";

// Il server Fastify gira sulla 3000 (o su API_URL); in sviluppo /api passa da qui.
// `npm run dev:lan`: HTTPS (certificato autofirmato) e raggiungibile dalla rete locale/hotspot,
// necessario per provare il gioco sul telefono e la VR sul visore. `npm run dev` resta in http su localhost.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === "lan" ? [basicSsl()] : [])],
  server: {
    port: 5173,
    proxy: Object.fromEntries(["/api", "/agent-manifest.json", "/links.json", "/agents"].map((p) => [p, { target: process.env.API_URL ?? "http://localhost:3000", xfwd: true }])),
    // Su Windows alcune scritture (editor, agenti) non arrivano al watcher e Vite serve moduli vecchi:
    // il polling controlla i file a intervalli e li ricarica sempre.
    watch: { usePolling: true, interval: 300 },
  },
}));
