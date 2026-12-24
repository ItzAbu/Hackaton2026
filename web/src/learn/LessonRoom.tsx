import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { TouchControls } from "../candidate/TouchControls";
import type { NetworkTarget, NetworkWork } from "../game/contracts";
import { lockPointer, RoomScene, tripBreaker } from "../game/engine";
import { useTouchMode } from "../game/input/device";
import { WallText } from "../game/puzzles/network/WallText";
import type { NetworkSystem, Room } from "../types/api";
import type { LearnTexts } from "./texts";

const noop = () => {};

/** Pannello sopra la stanza, con lo stesso lavoro della pagina (children). */
function Sheet({ title, close, onOutcome, onClose, children }: { title: string; close: string; onOutcome: boolean; onClose: () => void; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = root.current, outcome = onOutcome ? el?.querySelector<HTMLElement>(".ln-outcome") : null;
    if (outcome) {
      outcome.focus({ preventScroll: true });
      outcome.scrollIntoView({ block: "start" });
    } else if (!el?.contains(document.activeElement)) el?.focus(); // la scheda di un apparato si prende il fuoco da sola
  }, [onOutcome]);
  return (
    <div className="gm-dock">
      <div ref={root} tabIndex={-1} className="gm-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        <div className="gm-sheet-body">{children}</div>
        <div className="gm-sheet-foot"><button type="button" className="gm-btn" onClick={onClose}>{close}</button></div>
      </div>
    </div>
  );
}

/** Stanza 3D di un esercizio, a tutta finestra e senza server. Il lavoro è di ExerciseStep: qui si disegna e basta. */
export default function LessonRoom({ room, t, system, solved, works, fresh, network, aim, held, note, sheet, onSheet, onCloseSheet, onDevice, onCheck, onSay, onExit, children }: {
  room: Room; t: LearnTexts; system: NetworkSystem; solved: boolean; works: string;
  /** non è ancora stato toccato nulla: si spiegano i comandi */
  fresh: boolean;
  network: NetworkWork; aim: string; held: string; note: string;
  /** outcome: aperto dalla leva o da "Controlla", il fuoco va sulla spiegazione */
  sheet: "" | "board" | "outcome"; onSheet: (sheet: "board" | "outcome") => void; onCloseSheet: () => void;
  onDevice: (id: string) => void; onCheck: () => boolean; onSay: (text: string) => void; onExit: () => void; children: ReactNode;
}) {
  const touch = useTouchMode();
  const exit = useRef<HTMLButtonElement>(null);
  const open = sheet !== "";
  // si entra dal fondo (z positiva) guardando verso la porta
  const behind = room.scene.props.some((p) => p.type === "install-wall" && p.position[2] > 0);

  // Arrivati al primo pezzo i comandi si sanno: il riquadro coprirebbe il lavoro
  const [arrived, setArrived] = useState(false);
  if (aim && !arrived) setArrived(true);

  useEffect(() => { if (!open) exit.current?.focus(); }, [open]);
  // la pagina resta sotto: fuori dal Tab e dai lettori di schermo
  useLayoutEffect(() => {
    const page = document.querySelector(".co-app");
    page?.setAttribute("inert", "");
    return () => page?.removeAttribute("inert");
  }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") (open ? onCloseSheet : onExit)(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onCloseSheet, onExit]);

  const check = () => {
    if (onCheck()) return;
    tripBreaker(room.puzzles[0].id);
    onSheet("outcome");
  };
  const onTarget = (target: NetworkTarget) => {
    if ("breaker" in target) return check();
    if ("node" in target) onDevice(target.node);
    network.onTarget(target);
  };
  const onPropClick = (id: string) => {
    const prop = room.scene.props.find((p) => p.id === id);
    if (prop?.puzzleId) onSheet("board");
    else if (prop?.type !== "door") onSay(prop?.label ?? "");
    else if (solved) onExit();
    else onSay(t.door);
  };

  return createPortal(
    <div className="gm-game gm-practice ln-room">
      <RoomScene room={room} doorState={solved ? "unlocked" : "locked"} paused={open} onPropClick={onPropClick} network={{ ...network, onTarget }} />
      {touch && !open && <TouchControls onPause={noop} />}
      {!open && (
        <div className="gm-hud ln-bar">
          <h1>{room.puzzles[0].title}</h1>
          <div>
            {!solved && <button type="button" className="gm-btn gm-small" onClick={check}>{t.check}</button>}
            <button type="button" className="gm-btn gm-small" onClick={() => onSheet("board")}>{t.board}</button>
            <button ref={exit} type="button" className={`gm-btn gm-small${solved ? " gm-primary" : ""}`} onClick={onExit}>{t.exit}</button>
          </div>
        </div>
      )}
      {!open && <WallText aim={aim} held={held} />}
      {!open && (note || solved || (fresh && !arrived)) && <p className="gm-plate gm-say ln-tip" role="status">{note || (solved ? `${works} ${t.leaveRoom}` : t.tip(system, touch, behind))}</p>}
      {open && (
        <Sheet title={room.puzzles[0].title} close={t.backToRoom} onOutcome={sheet === "outcome"} onClose={() => {
          if (!touch) lockPointer(); // nel gesto, come in gioco
          onCloseSheet();
        }}>{children}</Sheet>
      )}
    </div>,
    document.body,
  );
}
