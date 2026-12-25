// I due giochi pronti, come li mostra la pagina della demo: titoli e tempi uguali a server/src/rooms/role-*/rooms.ts.
// Le immagini sono schermate vere del gioco (senza HUD né enigmi aperti).
import elettricista from "./rooms/elettricista-2.webp";
import heroElettricista from "./rooms/hero-elettricista.webp";
import heroSviluppatore from "./rooms/hero-sviluppatore.webp";
import sviluppatore from "./rooms/sviluppatore-2.webp";

export type SiteRoom = { title: string; minutes: number; image?: string };
export type SiteGame = { role: "sviluppatore" | "elettricista"; title: string; place: string; text: string; rooms: [SiteRoom, SiteRoom] };

/** rooms: le due stanze della demo. Per l'elettricista valgono i minuti con gli impianti accesi (senza sono 6 e 8): il totale è un massimo. */
export const GAMES: SiteGame[] = [
  {
    role: "sviluppatore",
    title: "Sviluppatore",
    place: "Un ufficio degli anni '90",
    text: "Codice da correggere, log da leggere e scelte tecniche. Prima di iniziare si sceglie il linguaggio.",
    rooms: [{ title: "Stagista", minutes: 6 }, { title: "Junior Developer", minutes: 8, image: sviluppatore }],
  },
  {
    role: "elettricista",
    title: "Elettricista",
    place: "Un cantiere a luci spente",
    text: "Cablaggi, misure col tester e sicurezza. Quando gli enigmi della stanza sono risolti, la luce torna.",
    rooms: [{ title: "Apprendista", minutes: 8 }, { title: "Aiuto elettricista", minutes: 10, image: elettricista }],
  },
];

/** Foto di riserva del corridoio (SiteBackdrop.tsx) e stanza dell'enigma della home. */
export const HERO_IMAGE = heroSviluppatore;
export const SITE_IMAGE = heroElettricista;
