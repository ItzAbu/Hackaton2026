import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Il server Fastify gira sulla 3000; in sviluppo /api passa da qui.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:3000" },
    // Su Windows alcune scritture (editor, agenti) non arrivano al watcher e Vite serve moduli vecchi:
    // il polling controlla i file a intervalli e li ricarica sempre.
    watch: { usePolling: true, interval: 300 },
  },
});
