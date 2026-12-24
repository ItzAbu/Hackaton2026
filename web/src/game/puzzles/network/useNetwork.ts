import { useMemo, useRef, useState } from "react";
import type { NetworkData, NetworkLink, NetworkMounted, Puzzle } from "../../../types/api";
import type { NetworkTarget, NetworkWork } from "../../contracts";
import type { Draft } from "../types";
import { networkAnswer } from "./config";
import { findTerminal, linkError, linkName, materialName, nodeName, pieceOf, PORT_TAKEN, portTaken, removeLink, terminalName } from "./links";
import { type Build, builtData, FREE, hasLinks, isMount, mountPiece } from "./mounts";
import { tr } from "../../text";

const NONE: NetworkLink[] = [];
type Hand = { puzzleId: string } & ({ material: string; from: string | null } | { type: string });

/** Punto di fissaggio a parole: che cosa succede con un clic, secondo quello che si ha in mano. */
function mountName(data: NetworkData, id: string, hand: Hand | null, sure: boolean): string {
  const node = data.nodes.find((n) => n.id === id), where = data.mounts?.find((m) => m.id === id)?.label ?? "";
  if (!node) return "";
  if (node.type === FREE) return hand && "type" in hand ? tr("Fissa qui: {0}", where) : tr("Punto libero: {0}", where);
  if (sure) return tr("Premi ancora: smonta {0} e toglie i {1}", nodeName(data, node), pieceOf(data.system).many);
  return hand ? nodeName(data, node) : tr("Smonta: {0}", nodeName(data, node));
}

const pieceName = (data: NetworkData, type: string) => data.stock?.find((s) => s.type === type)?.label ?? type;

/** Bersaglio del mirino a parole: "Quadro, morsetto L". */
function aimName(data: NetworkData, links: NetworkLink[], t: NetworkTarget, hand: Hand | null, sure: boolean): string {
  const { one, end } = pieceOf(data.system);
  if ("breaker" in t) return tr("Leva del quadro: prova l'impianto");
  if ("node" in t) { const n = data.nodes.find((x) => x.id === t.node); return n ? tr("Configura: {0}", nodeName(data, n)) : ""; }
  if ("stock" in t) return hand && "type" in hand && hand.type === t.stock ? tr("Rimetti sul banco: {0}", pieceName(data, t.stock)) : tr("Prendi: {0}", pieceName(data, t.stock));
  if ("mount" in t) return mountName(data, t.mount, hand, sure);
  if ("material" in t) return materialName(data, t.material);
  if ("link" in t) return links[t.link] ? tr("Togli il {0}: {1}", one, linkName(data, links[t.link])) : "";
  const f = findTerminal(data, t.terminal);
  if (!f) return "";
  const { label } = f.terminal;
  return `${nodeName(data, f.node)}, ${label.toLowerCase().startsWith(end) ? label : `${end} ${label}`}`;
}

/**
 * Bozze degli enigmi di una stanza e lavoro sulle pareti di montaggio. Un cavo posato sulla parete è la stessa
 * bozza del pannello: i collegamenti stanno una volta sola in drafts, `links` ne è la copia da disegnare.
 */
export function useNetwork(puzzles: Puzzle[], notify: (text: string) => void, openPanel: (puzzleId: string) => void) {
  const drafts = useRef(new Map<string, Draft>());
  const [links, setLinks] = useState<Record<string, NetworkLink[]>>({});
  const [mounted, setMounted] = useState<Record<string, NetworkMounted>>({});
  /** una cosa sola: un cavo o un pezzo */
  const [hand, setHand] = useState<Hand | null>(null);
  /** punto da cui si sta per smontare un pezzo con dei cavi: il secondo clic conferma */
  const [sure, setSure] = useState("");
  const [aim, setAim] = useState<NetworkTarget | null>(null);
  const dataOf = (id: string | undefined) => {
    const p = puzzles.find((x) => x.id === id);
    return p?.type === "network" ? { data: builtData(p.data, mounted[p.id]), solved: p.solved } : undefined;
  };
  // a impianto finito quello che è rimasto in mano sparisce
  const inHand = hand && dataOf(hand.puzzleId), mine = inHand && !inHand.solved ? hand : null;
  const piece = mine && "type" in mine ? mine : null, cable = mine && "material" in mine ? mine : null;
  // il pezzo dove il cavo era fissato può essere stato smontato dal pannello
  const held = cable?.from && inHand && !findTerminal(inHand.data, cable.from) ? { ...cable, from: null } : cable;

  const saveDraft = (id: string, draft: Draft) => {
    drafts.current.set(id, draft);
    if (draft.links) setLinks((old) => ({ ...old, [id]: draft.links! }));
    if (draft.mounted) setMounted((old) => ({ ...old, [id]: draft.mounted! }));
  };
  const lay = (id: string, data: NetworkData, next: NetworkLink[], pieces = drafts.current.get(id)?.mounted) =>
    saveDraft(id, {
      ...drafts.current.get(id), links: next, ...(pieces && { mounted: pieces }),
      answer: networkAnswer(data, next, drafts.current.get(id)?.config, pieces), changes: (drafts.current.get(id)?.changes ?? 0) + 1,
    });

  function onMount(id: string, data: NetworkData, mount: string) {
    const draft = drafts.current.get(id), now: Build = { links: draft?.links ?? NONE, mounted: draft?.mounted ?? {} };
    const node = data.nodes.find((n) => n.id === mount);
    if (!node || !isMount(data, mount)) return;
    const set = (type: string) => { const next = mountPiece(now, mount, type); lay(id, data, next.links, next.mounted); };
    if (piece?.puzzleId === id) {
      if (node.type !== FREE) return notify(tr("Qui c'è già un pezzo: per smontarlo servono le mani vuote."));
      set(piece.type);
      setHand(null);
      return notify(tr("Montato: {0}", pieceName(data, piece.type)));
    }
    if (node.type === FREE) return notify(tr("Prendi prima un pezzo dal banco"));
    if (held) return notify(tr("Hai un {0} in mano: usalo o rimettilo a posto.", pieceOf(data.system).one));
    if (hasLinks(now.links, mount) && sure !== mount) {
      setSure(mount);
      return notify(tr("Ha dei {0} collegati: premi ancora per smontarlo e toglierli.", pieceOf(data.system).many));
    }
    set("");
    notify(tr("Smontato: {0}", nodeName(data, node)));
  }

  function onTarget(t: NetworkTarget) {
    const puzzle = dataOf(t.puzzleId);
    if (!puzzle) return;
    setSure("");
    if (puzzle.solved) return notify(tr("Questo impianto è già finito."));
    if ("breaker" in t) return; // la prova la invia chi usa la scena
    if ("node" in t) {
      // la scheda dell'apparato sta nel pannello: si apre già su quella
      drafts.current.set(t.puzzleId, { answer: null, changes: 0, ...drafts.current.get(t.puzzleId), device: t.node });
      return openPanel(t.puzzleId);
    }
    const { data } = puzzle, now = drafts.current.get(t.puzzleId)?.links ?? NONE;
    const mine = held?.puzzleId === t.puzzleId ? held : null;
    if ("mount" in t) return onMount(t.puzzleId, data, t.mount);
    if ("stock" in t) return setHand(piece?.puzzleId === t.puzzleId && piece.type === t.stock ? null : { puzzleId: t.puzzleId, type: t.stock });
    if ("material" in t) return setHand(mine?.material === t.material ? null : { puzzleId: t.puzzleId, material: t.material, from: null });
    if ("link" in t) {
      if (!now[t.link]) return;
      lay(t.puzzleId, data, removeLink(now, t.link));
      return notify(tr("Tolto: {0}", linkName(data, now[t.link])));
    }
    if (piece) return notify(tr("Hai un pezzo in mano: fissalo a un punto libero o rimettilo sul banco."));
    if (!mine) return notify(data.system === "electric" ? tr("Prendi prima un cavo da una bobina") : tr("Prendi prima un {0}", pieceOf(data.system).one));
    if (!mine.from && portTaken(data.system, now, t.terminal)) return notify(tr(PORT_TAKEN));
    if (!mine.from || mine.from === t.terminal) return setHand({ ...mine, from: mine.from ? null : t.terminal });
    const link = { from: mine.from, to: t.terminal, material: mine.material }, error = linkError(data.system, now, link);
    if (error) return notify(error);
    lay(t.puzzleId, data, [...now, link]);
    setHand({ ...mine, from: null });
    notify(tr("Collegato: {0}", linkName(data, link)));
  }

  // un elenco per ogni parete, anche vuoto
  const laid = useMemo(() => Object.fromEntries(puzzles.flatMap((p) => (p.type === "network" ? [[p.id, links[p.id] ?? NONE]] : []))), [puzzles, links]);
  const aimData = dataOf(aim?.puzzleId)?.data;
  const heldName = () => {
    if (piece && inHand) return tr("In mano: {0}{1}", pieceName(inHand.data, piece.type), "");
    return held && inHand ? tr("In mano: {0}{1}", materialName(inHand.data, held.material), held.from ? tr(", fissato a {0}", terminalName(inHand.data, held.from)) : "") : "";
  };

  return {
    network: { links: laid, mounted, held, piece, onTarget, onAim: (t: NetworkTarget | null) => { setAim(t); setSure(""); } } satisfies NetworkWork,
    /** bozza di un enigma qualsiasi, per il pannello 2D e per quello del visore */
    draftOf: (id: string) => ({ loadDraft: () => drafts.current.get(id), saveDraft: (d: Draft) => saveDraft(id, d) }),
    aimText: aim && aimData ? aimName(aimData, laid[aim.puzzleId], aim, mine, "mount" in aim && sure === aim.mount) : "",
    heldText: heldName(),
  };
}
