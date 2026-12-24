// Solo per la prova dei modelli: il file .eval.ts non entra nei test normali
import { defineConfig } from "vitest/config";

export default defineConfig({ test: { include: ["src/agentic/valutazione/*.eval.ts"], environment: "node" } });
