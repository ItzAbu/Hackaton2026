// Impostazioni BYOK: restano solo in questo browser (docs/dati.md, "Guida agentica")
const STORAGE_KEY = "skillescape.byok";

export interface ByokSettings {
  router: string;
  model: string;
  key: string;
}

// Stesso elenco predefinito del server (AGENTIC_BYOK_ROUTERS)
export const BYOK_ROUTERS = [
  { label: "Otari (UE)", url: "https://eu.api.otari.ai/api/v1" },
  { label: "Otari", url: "https://api.otari.ai/api/v1" },
  { label: "OpenAI", url: "https://api.openai.com/v1" },
  { label: "OpenRouter", url: "https://openrouter.ai/api/v1" },
  { label: "Groq", url: "https://api.groq.com/openai/v1" },
  { label: "Google Gemini", url: "https://generativelanguage.googleapis.com/v1beta/openai" },
  { label: "Mistral", url: "https://api.mistral.ai/v1" },
];

export function loadByok(): ByokSettings | null {
  try {
    const { router, model, key } = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") ?? {};
    return [router, model, key].every((v) => typeof v === "string" && v) ? { router, model, key } : null;
  } catch {
    return null;
  }
}

/** Lancia se il browser non permette di salvare */
export function saveByok({ router, model, key }: ByokSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ router, model: model.trim(), key: key.trim() }));
}

export function clearByok(): void {
  localStorage.removeItem(STORAGE_KEY);
}
