// Formattazione in italiano; i valori mancanti diventano "n.d.".
const ND = "n.d.";

export const fInt = (v: number | null | undefined): string =>
  v == null ? ND : v.toLocaleString("it-IT");

export const fPct = (v: number | null | undefined): string =>
  v == null ? ND : `${(v * 100).toLocaleString("it-IT", { maximumFractionDigits: 0 })}%`;

export const fRating = (v: number | null | undefined): string =>
  v == null ? ND : `${v.toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} su 5`;

export function fDuration(sec: number | null | undefined): string {
  if (sec == null) return ND;
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m} min ${String(s % 60).padStart(2, "0")} s` : `${s} s`;
}

export function fDate(iso: string | null | undefined): string {
  if (!iso) return ND;
  return new Date(iso).toLocaleDateString("it-IT", { day: "2-digit", month: "short", year: "numeric" });
}

/** Oggi in Italia, "2026-12-24": si confronta con i giorni di rinnovo. */
export const romeToday = (): string => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });

export const fDateTime = (iso: string): string => new Date(iso).toLocaleString("it-IT", { dateStyle: "medium", timeStyle: "short" });

export function fShortDay(iso: string): string {
  return new Date(iso + (iso.length === 10 ? "T12:00:00" : "")).toLocaleDateString("it-IT", { day: "numeric", month: "short" }).replace(".", "");
}

// Tempo trascorso, es. "3 giorni fa".
export function fAgo(iso: string | null | undefined): string {
  if (!iso) return "mai";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "adesso";
  if (min < 60) return `${min} min fa`;
  const h = Math.floor(min / 60);
  if (h < 24) return h === 1 ? "1 ora fa" : `${h} ore fa`;
  const d = Math.floor(h / 24);
  if (d < 30) return d === 1 ? "1 giorno fa" : `${d} giorni fa`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return mo === 1 ? "1 mese fa" : `${mo} mesi fa`;
  const y = Math.floor(d / 365);
  return y === 1 ? "1 anno fa" : `${y} anni fa`;
}

// Cifra di mercato o business plan con la sua unità; null = cercata e non trovata.
export const fFigure = (v: number | null, unit: string): string =>
  v === null ? "non trovato" : `${v.toLocaleString("it-IT")} ${unit}`.trim();

// Data di una fonte: può essere solo un anno o un mese, in quel caso resta com'è.
export const fSourceDate = (d: string | null | undefined): string =>
  !d ? "non indicata" : /^\d{4}-\d{2}-\d{2}$/.test(d) ? fDate(`${d}T12:00:00`) : d;

export const isHttps = (url: string | null): url is string => !!url && /^https:\/\//i.test(url);
