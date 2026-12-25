// Inglese dei giochi completi: ogni testo che un candidato può vedere, in tutte le stanze di ogni ruolo.
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { config } from "../config.js";
import { CONSENT_TEXT, CONSENT_TEXT_EN, CONSENT_VERSION } from "../services/consent.js";
import { ROLES, composeGameId, getRoom, roleRoomIds, toPublicRoom } from "./catalog.js";
import { englishPlay, englishRoom, hasEnglish, isTranslated, toEnglish } from "./demo/en.js";
import { LANGUAGES } from "./languages.js";
import { addCompanyRoom } from "./registry.js";
import { EN } from "./role-elettricista/en.js";
import { ELECTRICIAN_NETWORK_PUZZLES } from "./role-elettricista/rooms.js";
import type { Room } from "./types.js";

const GAMES = ["elettricista", "sviluppatore", "sistemista"] as const;
/** Uguali nelle due lingue: formule, valori con l'unità, norme, comandi, nomi propri. */
const NEUTRAL = /^([\d\s.+×*/=()%-]+|[\d.]+ ?(V|A|mm²|kWh)|L|N|PE|V|A|kWh|P = [VI] [×/] [VI]|IP\d\d|CEI 64-8|DM 37\/08|POS|Anna|Bruno|Carla)$/;
const ITALIAN = /[àèéìòù«»]|\b(il|lo|gli|le|un|una|uno|di|del|della|dei|delle|che|con|non|sono|nel|nella|alla|dal|dalla|questo|quale|ogni|prima|poi|filo|presa|quadro|lampada|fase|terra|morsetto|cavo|interruttore|differenziale|magnetotermico)\b/i;

/** Tutti i testi che il candidato legge, codice escluso, con il loro posto nei dati. */
function texts(value: unknown, key = ""): string[] {
  if (typeof value === "string") return ["title", "prompt", "text", "label", "unit"].includes(key) ? [value] : [];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) => texts(v, Array.isArray(value) ? key : k));
}
/** Dati senza testi: il codice e tutto il resto devono restare identici. */
const shape = (value: unknown) => JSON.stringify(value, (k, v) => (["text", "label", "unit"].includes(k) && typeof v === "string" ? "" : v));
/** Le cifre di un testo, senza separatori di decimali e migliaia. */
const digits = (t: string) => (t.replace(/(\d)[.,](?=\d)/g, "$1").match(/\d+/g) ?? []).sort().join();

/** Stanze del ruolo; quelle dell'elettricista con tutti gli impianti, anche se sono spenti. */
const roomsOf = (role: string): Room[] => roleRoomIds(role).map((id) => {
  const room = getRoom(id)!;
  const missing = ELECTRICIAN_NETWORK_PUZZLES.filter((p) => role === "elettricista" && p.level === room.level && !room.puzzles.includes(p) && !room.puzzles.some((q) => q.id === p.id));
  return { ...room, puzzles: [...room.puzzles, ...missing] };
});
const view = (room: Room, language: string) =>
  toPublicRoom(room, { puzzleIds: room.puzzles.map((p) => p.id), language, states: [], remainingSec: 1, paused: false, pauseLeftSec: 0 });

afterEach(() => { config.englishGames = false; });

describe.each(GAMES.filter((role) => roleRoomIds(role).length))("inglese del gioco %s", (role) => {
  const rooms = roomsOf(role);
  const views = rooms.flatMap((room) => (ROLES[role].usesLanguages ? LANGUAGES.map((l) => l.id) : ["python"]).map((l) => ({ room, pub: view(room, l) })));
  const hints = [...new Set(rooms.flatMap((r) => r.puzzles.flatMap((p) => p.hints)))];
  const all = [...new Set([ROLES[role].title, ...views.flatMap((v) => texts(v.pub)), ...hints])];

  // gli altri due ruoli hanno i loro testi neutri in role-*/en.test.ts
  if (role === "elettricista") it("ogni testo e ogni aiuto ha la traduzione, nessuna voce in più o diversa dalla demo", () => {
    expect(all.length).toBeGreaterThan(400);
    expect(all.filter((t) => !isTranslated(t, role) && !NEUTRAL.test(t))).toEqual([]);
    expect(Object.keys(EN).filter((t) => !all.includes(t) || (isTranslated(t) && toEnglish(t) !== EN[t]))).toEqual([]);
  });

  it("nessun italiano rimasto e stessi numeri", () => {
    const pairs = all.filter((t) => isTranslated(t, role)).map((t) => [t, toEnglish(t, role)] as const);
    expect(pairs.filter(([, en]) => !en.trim() || ITALIAN.test(en.replace("(piano operativo di sicurezza)", "")))).toEqual([]);
    expect(pairs.filter(([it, en]) => digits(it) !== digits(en))).toEqual([]);
  });

  it("stessa forma dei dati, senza soluzioni né aiuti", () => {
    for (const { room, pub } of views) {
      const en = englishRoom(pub);
      expect(Object.keys(en.puzzles)).toEqual(pub.puzzles.map((p) => p.id));
      expect(Object.keys(en.props)).toEqual(pub.scene.props.map((p) => p.id));
      for (const p of pub.puzzles) {
        expect(shape(en.puzzles[p.id]!.data), p.id).toBe(shape(p.data));
        // due voci diverse in italiano non diventano uguali in inglese
        for (const list of ["options", "items", "left", "right"]) {
          const words = ((en.puzzles[p.id]!.data[list] ?? []) as { text: string }[]).map((x) => x.text);
          expect(new Set(words).size, `${p.id} ${list}`).toBe(words.length);
        }
      }
      const json = JSON.stringify(en);
      for (const key of ["solution", "accepted", "hints", "variants", "tolerance", "points", "nets", "mounted", "example", "rules"]) expect(json).not.toContain(`"${key}"`);
      for (const h of room.puzzles.flatMap((p) => p.hints)) expect(json).not.toContain(JSON.stringify(toEnglish(h, role)).slice(1, -1));
    }
  });

  it("spento di base; acceso vale per il gioco standard e per quelli composti di stanze nostre", () => {
    const ids = roleRoomIds(role), composed = composeGameId(role, ids.slice(0, 2));
    expect(hasEnglish(role) || hasEnglish(composed)).toBe(false);
    config.englishGames = true;
    expect(hasEnglish(role) && hasEnglish(composed)).toBe(true);
    const own = `az-${role}`;
    addCompanyRoom({ ...getRoom(ids[0]!)!, id: own, companyId: "c1", puzzles: [] });
    expect(hasEnglish(composeGameId(role, [ids[0]!, own]))).toBe(false);
    expect(Object.keys(englishPlay(ROLES[role], ids.map((id) => getRoom(id)!)).rooms)).toEqual(ids);
  });
});

it("nome dei punti di fissaggio: in inglese non dice quale pezzo ci va", () => {
  for (const p of ELECTRICIAN_NETWORK_PUZZLES) {
    const labels = (list: unknown) => ((list ?? []) as { label: string }[]).map((x) => toEnglish(x.label, "elettricista").toLowerCase());
    for (const m of labels(p.data.mounts)) for (const s of labels(p.data.stock)) expect(m, p.id).not.toContain(s);
  }
});

it("solo i tre ruoli tradotti; le demo sempre, i giochi sconosciuti mai", () => {
  expect(hasEnglish("demo-elettricista")).toBe(true);
  config.englishGames = true;
  for (const game of ["contabile", "idraulico", "demo-idraulico", "personalizzato", "dev-1", "", "elettricista:", "elettricista:st-01"]) expect(hasEnglish(game), game).toBe(false);
});

// Se cambia l'italiano: si aggiorna anche CONSENT_TEXT_EN, poi si copiano qui le impronte nuove di tutti e due
it("informativa: l'inglese segue l'italiano della stessa versione", () => {
  const print = (t: string) => createHash("sha256").update(t).digest("hex").slice(0, 12);
  expect({ version: CONSENT_VERSION, it: print(CONSENT_TEXT), en: print(CONSENT_TEXT_EN) }).toEqual({ version: "2026-12-25-v5", it: "b9a88ed10b51", en: "031143219c88" });
});
