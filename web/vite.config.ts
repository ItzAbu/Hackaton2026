import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Il server Fastify gira sulla 3000; in sviluppo /api passa da qui.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:3000" },
  },
});
