import { useMemo, useRef, useState } from "react";
import type { NetworkData, NetworkLink, Puzzle } from "../../../types/api";
import type { NetworkTarget, NetworkWork } from "../../contracts";
import type { Draft } from "../types";
import { networkAnswer } from "./config";
import { findTerminal, linkError, linkName, materialName, nodeName, pieceOf, PORT_TAKEN, portTaken, removeLink, terminalName } from "./links";
import { tr } from "../../text";

const NONE: NetworkLink[] = [];

/** Bersaglio del mirino a parole: "Quadro, morsetto L". */
function aimName(data: NetworkData, links: NetworkLink[], t: NetworkTarget): string {
  const { one, end } = pieceOf(data.system);
  if ("breaker" in t) return tr("Leva del quadro: prova l'impianto");
  if ("node" in t) { const n = data.nodes.find((x) => x.id === t.node); return n ? tr("Configura: {0}", nodeName(data, n)) : ""; }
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
  const [hand, setHeld] = useState<NetworkWork["held"]>(null);
  const [aim, setAim] = useState<NetworkTarget | null>(null);
  const dataOf = (id: string | undefined) => {
    const p = puzzles.find((x) => x.id === id);
    return p?.type === "network" ? { data: p.data, solved: p.solved } : undefined;
  };
  // a impianto finito il cavo rimasto in mano sparisce
  const held = hand && !dataOf(hand.puzzleId)?.solved ? hand : null;

  const saveDraft = (id: string, draft: Draft) => {
    drafts.current.set(id, draft);
    if (draft.links) setLinks((old) => ({ ...old, [id]: draft.links! }));
  };
  const lay = (id: string, data: NetworkData, next: NetworkLink[]) =>
    saveDraft(id, { ...drafts.current.get(id), links: next, answer: networkAnswer(data, next, drafts.current.get(id)?.config), changes: (drafts.current.get(id)?.changes ?? 0) + 1 });

  function onTarget(t: NetworkTarget) {
    const puzzle = dataOf(t.puzzleId);
    if (!puzzle) return;
    if (puzzle.solved) return notify(tr("Questo impianto è già finito."));
    if ("breaker" in t) return; // la prova la invia chi usa la scena
    if ("node" in t) {
      // la scheda dell'apparato sta nel pannello: si apre già su quella
      drafts.current.set(t.puzzleId, { answer: null, changes: 0, ...drafts.current.get(t.puzzleId), device: t.node });
      return openPanel(t.puzzleId);
    }
    const { data } = puzzle, now = drafts.current.get(t.puzzleId)?.links ?? NONE;
    const mine = held?.puzzleId === t.puzzleId ? held : null;
    if ("material" in t) return setHeld(mine?.material === t.material ? null : { puzzleId: t.puzzleId, material: t.material, from: null });
    if ("link" in t) {
      if (!now[t.link]) return;
      lay(t.puzzleId, data, removeLink(now, t.link));
      return notify(tr("Tolto: {0}", linkName(data, now[t.link])));
    }
    if (!mine) return notify(data.system === "electric" ? tr("Prendi prima un cavo da una bobina") : tr("Prendi prima un {0}", pieceOf(data.system).one));
    if (!mine.from && portTaken(data.system, now, t.terminal)) return notify(tr(PORT_TAKEN));
    if (!mine.from || mine.from === t.terminal) return setHeld({ ...mine, from: mine.from ? null : t.terminal });
    const link = { from: mine.from, to: t.terminal, material: mine.material }, error = linkError(data.system, now, link);
    if (error) return notify(error);
    lay(t.puzzleId, data, [...now, link]);
    setHeld({ ...mine, from: null });
    notify(tr("Collegato: {0}", linkName(data, link)));
  }

  // un elenco per ogni parete, anche vuoto
  const laid = useMemo(() => Object.fromEntries(puzzles.flatMap((p) => (p.type === "network" ? [[p.id, links[p.id] ?? NONE]] : []))), [puzzles, links]);
  const heldData = dataOf(held?.puzzleId)?.data, aimData = dataOf(aim?.puzzleId)?.data;

  return {
    network: { links: laid, held, onTarget, onAim: setAim } satisfies NetworkWork,
    /** bozza di un enigma qualsiasi, per il pannello 2D e per quello del visore */
    draftOf: (id: string) => ({ loadDraft: () => drafts.current.get(id), saveDraft: (d: Draft) => saveDraft(id, d) }),
    aimText: aim && aimData ? aimName(aimData, laid[aim.puzzleId], aim) : "",
    heldText: held && heldData ? tr("In mano: {0}{1}", materialName(heldData, held.material), held.from ? tr(", fissato a {0}", terminalName(heldData, held.from)) : "") : "",
  };
}
