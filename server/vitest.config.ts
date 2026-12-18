import { defineConfig } from "vitest/config";

// I test usano tutti lo stesso database SQLite: i file girano uno alla volta,
// così i conteggi globali (statistiche admin) non cambiano sotto i piedi di un altro test.
export default defineConfig({
  test: { fileParallelism: false, setupFiles: ["src/test-setup.ts"] },
});
