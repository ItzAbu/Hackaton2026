// Titolo dinamico della pagina (es. nome del candidato): le pagine lo impostano, la Shell lo legge.
import { useSyncExternalStore } from "react";

let current: { path: string; title: string } | null = null;
const listeners = new Set<() => void>();

export function setPageTitle(path: string, title: string | null): void {
  current = title ? { path, title } : null;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Titolo personalizzato per il percorso, o null. */
export function usePageTitle(path: string): string | null {
  const c = useSyncExternalStore(subscribe, () => current);
  return c && c.path === path ? c.title : null;
}
