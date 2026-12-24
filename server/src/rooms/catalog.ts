// Interfaccia pubblica del catalogo stanze (il resto del server importa solo da qui).
// Le soluzioni, gli aiuti e le versioni accettate restano nei file del catalogo: le funzioni che
// producono dati per il client (toPublicRoom) non li copiano mai.
import { checkAnswer, evaluateAnswer, isAnswerValid } from "./answer.js";
import { CUSTOM_ROLE } from "./custom/compile.js";
import { LANGUAGES, isLanguage } from "./languages.js";
import { ALL_ROOMS, ROLE_DEFS, ROOMS_BY_ID, ROOM_OF_PUZZLE, findPuzzle } from "./registry.js";
import type { LanguageId, NetworkMount, NetworkNode, Puzzle, Room, SceneProp } from "./types.js";

export { LANGUAGES, isLanguage, checkAnswer, evaluateAnswer, isAnswerValid };
export type { LanguageId, Room };

/**
 * Stanza di partenza delle vecchie sessioni (compatibilità con routes/ attuali).
 * @deprecated le nuove partite iniziano da ROLE_ROOM_IDS[0].
 */
export const DEFAULT_ROOM_ID = "dev-1";

export type RoleId = keyof typeof ROLE_DEFS;
/** Dati pubblici di tutti i ruoli del registro, anche quelli non ancora disponibili. */
export const ROLES = Object.fromEntries(
  Object.entries(ROLE_DEFS).map(([id, { title, usesLanguages }]) => [id, { id, title, usesLanguages }]),
) as Record<RoleId, { id: RoleId; title: string; usesLanguages: boolean }>;
/** Ruolo del registro, anche non disponibile: per le partite e i candidati già salvati. */
export const isKnownRole = (x: unknown): x is RoleId => typeof x === "string" && Object.hasOwn(ROLE_DEFS, x);
/** Ruolo che si può scegliere adesso (inviti, demo, catalogo aziende): per i dati che arrivano dal client. */
export const isRoleId = (x: unknown): x is RoleId => isKnownRole(x) && ROLE_DEFS[x].available;

/** Ruolo ammesso per un gioco composto: uno dei nostri o "personalizzato" (solo stanze dell'azienda). */
export const isComposableRole = (x: unknown): x is RoleId => isRoleId(x) || x === CUSTOM_ROLE;
/** Campo `custom: true` nelle risposte alle aziende, solo per le stanze scritte da loro. */
export const customFlag = (room: Room | undefined) => (room?.companyId ? { custom: true as const } : {});

const gameOf = (r: Room) => r.game ?? r.role;

export const MAX_GAME_ROOMS = 5;

/** Id di un gioco composto: "<ruolo>:<stanza>,<stanza>". L'id di un gioco standard è il ruolo. */
export const composeGameId = (role: string, roomIds: string[]) => `${role}:${roomIds.join(",")}`;

/**
 * Le stanze (non legacy) del gioco: per un ruolo in ordine di livello (1 = la più facile), per un gioco
 * composto nell'ordine scelto, comprese le stanze pubblicate dalle aziende (di chi sono lo controlla routes/custom-games.ts). [] se il gioco non esiste o l'elenco non è valido.
 */
export function roleRoomIds(gameId: string): string[] {
  const sep = gameId.indexOf(":");
  const role = sep < 0 ? gameId : gameId.slice(0, sep);
  const all = ALL_ROOMS.filter((r) => !r.legacy && gameOf(r) === role)
    .sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
    .map((r) => r.id);
  if (sep < 0) return all;
  const ids = gameId.slice(sep + 1).split(",");
  return ids.length <= MAX_GAME_ROOMS && new Set(ids).size === ids.length && ids.every((id) => all.includes(id) || ROOMS_BY_ID.get(id)?.companyId) ? ids : [];
}

/** Ruolo di un gioco giocabile, standard o composto; undefined per "dev-1" e per gli id non validi. */
export function gameRole(gameId: string): RoleId | undefined {
  const role = gameId.split(":", 1)[0];
  return isKnownRole(role) && roleRoomIds(gameId).length > 0 ? role : undefined;
}

/** Ruolo di una stanza (anche dev-1 = sviluppatore); undefined se la stanza non esiste. */
export const roleOfRoom = (roomId: string): string | undefined => {
  const r = ROOMS_BY_ID.get(roomId);
  return r && gameOf(r);
};

/** Le stanze del ruolo sviluppatore (invariato per il resto del server). dev-1 non c'è. */
export const ROLE_ROOM_IDS: string[] = roleRoomIds("sviluppatore");

/** Stanza per id, anche la legacy dev-1. Contiene le soluzioni: mai da inviare al client. */
export function getRoom(id: string): Room | undefined {
  return ROOMS_BY_ID.get(id);
}

/** Dati comuni del riassunto di una stanza (il `status` lo aggiunge chi conosce lo stato della sessione). */
export function roomSummaryBase(room: Room) {
  return {
    id: room.id,
    level: room.level ?? 1,
    title: room.title,
    layout: room.scene.layout,
    timeLimitSec: room.timeLimitSec,
    puzzleCount: room.pick ?? room.puzzles.length,
  };
}

const hasCode = (p: Puzzle) => Array.isArray(p.data.code);
const isPractical = (p: Puzzle) => p.data.view !== undefined;
const isLogic = (p: Puzzle) => p.skill === "logica";
/** Gli impianti stanno solo sulla parete di montaggio e la parete riceve solo impianti. */
const isNetwork = (p: Puzzle) => p.type === "network";
const isWall = (p: SceneProp) => p.type === "install-wall";

/**
 * Estrae `pick` id di enigma dal pool della stanza, con `rng` (0 <= x < 1; passare Math.random in produzione,
 * un generatore con seme nei test). Regole: almeno metà enigmi con codice (arrotondato per eccesso)
 * e almeno uno di logica. Ruoli senza linguaggi: almeno una prova pratica (data.view) e una teorica.
 * Con una parete per impianti (install-wall): esattamente un enigma `network`, fuori dal conto di pratiche e teoriche. Si rimescola finché le regole sono rispettate. Per dev-1 restituisce tutti gli enigmi.
 * Lancia se la stanza non esiste. L'ordine restituito è quello in cui compaiono nella stanza (e sulle prop).
 */
export function pickPuzzleIds(roomId: string, rng: () => number): string[] {
  const room = ROOMS_BY_ID.get(roomId);
  if (!room) throw new Error(`Stanza sconosciuta: ${roomId}`);
  if (!room.pick) return room.puzzles.map((p) => p.id);
  const pool = [...room.puzzles];
  const networks = room.scene.props.some(isWall) ? 1 : 0;
  let picked: Puzzle[] = [];
  for (let attempt = 0; attempt < 1000; attempt++) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    picked = pool.slice(0, room.pick);
    const others = picked.filter((p) => !isNetwork(p));
    const ok = others.length !== picked.length - networks ? false : !ROLES[room.role as RoleId].usesLanguages
      ? others.some(isPractical) && others.some((p) => !isPractical(p))
      : picked.filter(hasCode).length >= Math.ceil(room.pick / 2) && picked.some(isLogic);
    if (ok) break;
  }
  return picked.map((p) => p.id);
}

/** Stato di un enigma nella sessione (da ciò che il server ha salvato). */
export interface PuzzleStateInput {
  puzzleId: string;
  attempts: number;
  hintsUsed: number;
  solvedAt: Date | null;
}

export interface PublicRoomOptions {
  /** enigmi estratti per questa sessione, nell'ordine in cui sono stati estratti */
  puzzleIds: string[];
  /** linguaggio scelto; se assente o sconosciuto vale python */
  language?: string | null;
  states: PuzzleStateInput[];
  remainingSec: number;
  paused: boolean;
  pauseLeftSec: number;
}

/**
 * Vista per il candidato (forma `Room` di web/src/types/api.ts): solo gli enigmi estratti, nel linguaggio scelto,
 * senza soluzioni, aiuti, versioni accettate, punti e tempi attesi. Le prop `slot` ricevono a turno i puzzleId
 * (in ordine di puzzleIds: stessi id = stessa assegnazione), quella `install-wall` solo l'enigma `network`. La porta è bloccata finché non sono risolti tutti.
 */
export function toPublicRoom(room: Room, o: PublicRoomOptions) {
  const lang: LanguageId = isLanguage(o.language) ? o.language : "python";
  const byId = new Map(o.states.map((s) => [s.puzzleId, s]));
  const chosen = o.puzzleIds
    .map((id) => room.puzzles.find((p) => p.id === id))
    .filter((p): p is Puzzle => p !== undefined);
  // I posti della stanza vanno ai nodi in ordine per tipo; quelli in più restano sulla parete di montaggio
  const withPlaces = (data: Record<string, unknown>) => {
    const used: Record<string, number> = {};
    for (const n of data.nodes as NetworkNode[]) {
      const place = room.places?.[n.type]?.[(used[n.type] = (used[n.type] ?? -1) + 1)];
      if (place) n.place = { ...place };
    }
    // un punto di fissaggio ha il posto per id, non per tipo: così non si capisce che cosa ci va
    for (const m of (data.mounts ?? []) as NetworkMount[]) {
      const place = room.places?.[m.id]?.[0];
      if (place) m.place = { ...place };
    }
    return data;
  };
  const puzzles = chosen.map((p) => {
    const s = byId.get(p.id);
    // copia profonda dei soli dati pubblici della variante
    const data = structuredClone(p.variants ? (p.variants[lang] ?? p.variants.python).data : p.data);
    return {
      id: p.id,
      level: p.level,
      type: p.type,
      skill: p.skill,
      title: p.title,
      prompt: p.prompt,
      data: isNetwork(p) ? withPlaces(data) : data,
      hintsAvailable: p.hints.length,
      hintsUsed: s?.hintsUsed ?? 0,
      solved: s?.solvedAt != null,
      attempts: s?.attempts ?? 0,
    };
  });
  const allSolved = puzzles.length > 0 && puzzles.every((p) => p.solved);
  const networks = chosen.filter(isNetwork);
  const others = chosen.filter((p) => !isNetwork(p));
  const props = room.scene.props.map((pr: SceneProp) => {
    const puzzleId = pr.slot ? (isWall(pr) ? networks : others).shift()?.id : pr.puzzleId;
    // Solo campi pubblici noti: un campo riservato aggiunto in futuro non arriva al client
    return {
      id: pr.id,
      type: pr.type,
      position: pr.position,
      ...(pr.rotationY !== undefined ? { rotationY: pr.rotationY } : {}),
      ...(pr.label !== undefined ? { label: pr.label } : {}),
      ...(puzzleId ? { puzzleId } : {}),
      ...(pr.type === "door" ? { locked: !allSolved } : {}),
    };
  });
  return {
    id: room.id,
    title: room.title,
    level: room.level ?? 1,
    timeLimitSec: room.timeLimitSec,
    remainingSec: o.remainingSec,
    paused: o.paused,
    pauseLeftSec: o.pauseLeftSec,
    role: room.role,
    skills: room.skills,
    scene: { layout: room.scene.layout, props },
    puzzles,
  };
}

/** Aiuti dell'enigma, in ordine (uguali per tutti i linguaggi). [] se l'enigma non esiste. */
export function getHints(puzzleId: string, _language?: string | null): string[] {
  return [...(findPuzzle(puzzleId)?.hints ?? [])];
}

/** Dati non segreti dell'enigma per il dettaglio delle aziende. */
export function puzzleMeta(puzzleId: string):
  | { id: string; roomId: string; level: number; skill: string; title: string; type: Puzzle["type"]; points: number; expectedSec: number }
  | undefined {
  const p = findPuzzle(puzzleId);
  if (!p) return undefined;
  return {
    id: p.id, roomId: ROOM_OF_PUZZLE.get(p.id)!, level: p.level, skill: p.skill, title: p.title,
    type: p.type, points: p.points, expectedSec: p.expectedSec,
  };
}
