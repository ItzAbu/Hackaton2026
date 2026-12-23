// Lingua delle pagine pubbliche e della guida (italiano o inglese): una scelta sola per tutte.
// Ordine: ?lang=it|en (si salva), lingua salvata, lingua del browser.
import { useEffect, useSyncExternalStore } from "react";

export type Lang = "it" | "en";

const STORAGE_KEY = "skillescape.lang";

const isLang = (v: unknown): v is Lang => v === "it" || v === "en";
const fromUrl = () => new URLSearchParams(location.search).get("lang");

/** Solo per i browser che non permettono di salvare */
let unsaved: Lang | null = null;
const listeners = new Set<() => void>();

function stored(): Lang | null {
  // Scelta che non si è potuta salvare: vale più di quella vecchia rimasta nel browser
  if (unsaved) return unsaved;
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
}

function save(lang: Lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
    unsaved = null;
  } catch {
    unsaved = lang;
  }
}

export function detectLang(): Lang {
  const url = fromUrl();
  if (isLang(url)) return url;
  const first = navigator.languages?.[0] ?? navigator.language;
  return stored() ?? (first?.toLowerCase().startsWith("it") ? "it" : "en");
}

function setLang(lang: Lang) {
  save(lang);
  // L'URL vince sulla scelta salvata: va aggiornato, o il commutatore non avrebbe effetto
  const url = new URL(location.href);
  if (url.searchParams.has("lang")) {
    url.searchParams.set("lang", lang);
    history.replaceState(history.state, "", url);
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useLang(): [Lang, (lang: Lang) => void] {
  const lang = useSyncExternalStore(subscribe, detectLang);
  useEffect(() => {
    const url = fromUrl();
    if (isLang(url)) save(url);
  }, []);
  return [lang, setLang];
}

/** Come useLang, per le pagine intere: dichiara la lingua del documento e la ripristina all'uscita. */
export function usePageLang(): [Lang, (lang: Lang) => void] {
  const [lang, set] = useLang();
  useEffect(() => {
    document.documentElement.lang = lang;
    return () => { document.documentElement.lang = "it"; };
  }, [lang]);
  return [lang, set];
}
