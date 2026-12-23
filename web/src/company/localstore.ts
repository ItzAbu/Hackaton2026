// Dati salvati solo sul browser (localStorage). Mai inviati al server.
function get(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function set(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* spazio finito o accesso negato */ }
}
function del(key: string): void {
  try { localStorage.removeItem(key); } catch { /* ignora */ }
}

const noteKey = (id: string) => `co-notes:${id}`;
export const loadNotes = (id: string): string => get(noteKey(id)) ?? "";
export const saveNotes = (id: string, text: string): void => (text ? set(noteKey(id), text) : del(noteKey(id)));
export const clearNotes = (id: string): void => del(noteKey(id));

// Risultati già aperti in questo browser (solo id), per segnare quelli nuovi nell'elenco.
const SEEN = "co-seen";
export function loadSeen(): Set<string> {
  try { return new Set(JSON.parse(get(SEEN) ?? "[]") as string[]); } catch { return new Set(); }
}
export const markSeen = (id: string): void => set(SEEN, JSON.stringify([...loadSeen().add(id)]));

// Primi passi della Panoramica.
const FLAGS = { dismissed: "co-onboard-dismissed", report: "co-onboard-report", compare: "co-onboard-compare" } as const;
export type Flag = keyof typeof FLAGS;
export const getFlag = (f: Flag): boolean => get(FLAGS[f]) === "1";
export const setFlag = (f: Flag, on = true): void => (on ? set(FLAGS[f], "1") : del(FLAGS[f]));
