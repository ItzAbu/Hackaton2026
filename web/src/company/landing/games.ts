// I due giochi pronti, come li mostra il sito: livelli e tempi uguali a server/src/rooms/role-*/rooms.ts.
// Le immagini sono schermate vere del gioco (senza HUD né enigmi aperti).
const shots = import.meta.glob<string>("./rooms/*.webp", { eager: true, query: "?url", import: "default" });

export type SiteRoom = { n: number; title: string; minutes: number; image: string };
export type SiteGame = { role: "sviluppatore" | "elettricista"; title: string; place: string; text: string; rooms: SiteRoom[] };

const MINUTES = [6, 8, 10, 12, 14];

const rooms = (role: string, titles: string[]): SiteRoom[] =>
  titles.map((title, i) => ({ n: i + 1, title, minutes: MINUTES[i], image: shots[`./rooms/${role}-${i + 1}.webp`] }));

export const GAMES: SiteGame[] = [
  {
    role: "sviluppatore",
    title: "Sviluppatore",
    place: "Un ufficio degli anni '90",
    text: "Codice da correggere, log da leggere e scelte tecniche. Prima di iniziare si sceglie il linguaggio.",
    rooms: rooms("sviluppatore", ["Stagista", "Junior Developer", "Mid Developer", "Senior Developer", "Tech Lead"]),
  },
  {
    role: "elettricista",
    title: "Elettricista",
    place: "Un cantiere a luci spente",
    text: "Cablaggi, misure col tester e sicurezza. Quando gli enigmi della stanza sono risolti, la luce torna.",
    rooms: rooms("elettricista", ["Apprendista", "Aiuto elettricista", "Elettricista qualificato", "Elettricista specializzato", "Responsabile tecnico"]),
  },
];

/** Apertura della home e stanza dell'enigma. */
export const HERO_IMAGE = shots["./rooms/hero-sviluppatore.webp"];
export const SITE_IMAGE = shots["./rooms/hero-elettricista.webp"];
