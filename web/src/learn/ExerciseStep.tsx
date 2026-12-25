import { Component, lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { hasWebGL } from "../candidate/webgl";
import { DeviceCard } from "../game/puzzles/network/DeviceCard";
import { MountList } from "../game/puzzles/network/MountList";
import { type Build as Wires, builtData } from "../game/puzzles/network/mounts";
import { NetworkBoard } from "../game/puzzles/network/NetworkBoard";
import { PingBench } from "../game/puzzles/network/PingBench";
import { useNetwork } from "../game/puzzles/network/useNetwork";
import type { NetworkConfig, NetworkData, Puzzle, Room } from "../types/api";
import { readWork, saveWork } from "./progress";
import type { LearnTexts } from "./texts";
import { type Build, EMPTY_BUILD, type Exercise, type Lesson, type Problem } from "./types";

// three.js si scarica solo entrando nella stanza
const LessonRoom = lazy(() => import("./LessonRoom"));

/** indizi dopo un tentativo, soluzione dopo tre */
const HINTS_AFTER = 1, SOLUTION_AFTER = 3;
const NOTE_MS = 3500;

/** Impianto fermo: si guarda, non si cambia. Gli apparati di rete si aprono per leggerne la configurazione. */
export function StillBoard({ data, build }: { data: NetworkData; build: Build }) {
  const [device, setDevice] = useState("");
  const built = useMemo(() => builtData(data, build.mounted), [data, build.mounted]);
  return (
    <div className="ln-still">
      <NetworkBoard data={built} links={build.links} config={build.config} disabled onChange={() => {}} device={device} onDevice={setDevice}>
        <DeviceCard ref={null} data={built} config={build.config} device={device} onDevice={setDevice} onChange={() => {}} disabled />
      </NetworkBoard>
    </div>
  );
}

/** Apparato aperto. jump: ci si è arrivati dallo schema o dalla stanza, la sua scheda prende il fuoco */
type Device = { id: string; jump: boolean };

/** Schema 2D dell'esercizio: pezzi, collegamenti, configurazione e ping. */
function Workbench({ data, build, device, disabled, onWires, onConfig, onDevice }: {
  data: NetworkData; build: Build; device: Device; disabled: boolean;
  onWires: (next: Wires) => void; onConfig: (config: NetworkConfig) => void; onDevice: (device: Device) => void;
}) {
  const [point, setPoint] = useState({ id: "" });
  const card = useRef<HTMLDivElement>(null);
  const built = useMemo(() => builtData(data, build.mounted), [data, build.mounted]);
  useEffect(() => {
    if (!device.jump) return;
    card.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: "nearest" });
  }, [device]);
  return (
    <>
      {data.mounts && <div className="nb"><MountList data={data} build={build} open={point} onChange={onWires} disabled={disabled} /></div>}
      <NetworkBoard data={built} links={build.links} config={build.config} disabled={disabled} onChange={(links) => onWires({ links, mounted: build.mounted })}
        device={device.id} onDevice={(id) => onDevice({ id, jump: true })} onPoint={data.mounts && ((id) => setPoint({ id }))}>
        <DeviceCard ref={card} data={built} config={build.config} device={device.id} onDevice={(id) => onDevice({ id, jump: false })} onChange={onConfig} disabled={disabled} />
      </NetworkBoard>
      {data.system === "lan" && <PingBench data={built} links={build.links} config={build.config} />}
    </>
  );
}

/** Un problema alla volta, il più importante per primo. */
function Problems({ list: [first, ...others], stale, t }: { list: Problem[]; stale: boolean; t: LearnTexts }) {
  const show = (p: Problem) => (
    <article key={p.id}>
      <h3>{p.what}</h3>
      <p>{p.why}</p>
      <p><strong>{t.look}:</strong> {p.look}</p>
    </article>
  );
  return (
    <>
      {show(first)}
      {others.length > 0 && <details><summary>{t.others(others.length)}</summary>{others.map(show)}</details>}
      {stale && <p>{t.changed}</p>}
    </>
  );
}

/** La stanza 3D non si carica o si rompe: si torna allo schema, il lavoro è fuori da qui. */
class RoomGuard extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    if (import.meta.env.DEV) console.error("[stanza 3D]", error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Esercizio: lo stesso lavoro sullo schema e nella stanza. `next` compare quando funziona; `works`: che cosa dire in quel momento. */
export function ExerciseStep({ lesson, exercise, t, titleRef, works = t.works, onSolved, next }: {
  lesson: Lesson; exercise: Exercise; t: LearnTexts; titleRef: Ref<HTMLHeadingElement>; works?: string; onSolved: () => void; next: { label: string; go: () => void };
}) {
  const start = exercise.start ?? EMPTY_BUILD;
  // il lavoro lasciato a metà ricaricando la pagina
  const [first] = useState(() => readWork(exercise.id, exercise.data) ?? start);
  const [config, setConfig] = useState(first.config);
  const [device, setDevice] = useState<Device>({ id: "", jump: false });
  const [checked, setChecked] = useState<Build | null>(null);
  const [tries, setTries] = useState(0);
  const [solved, setSolved] = useState(false);
  const [hints, setHints] = useState(0);
  const [shown, setShown] = useState(false);

  const [webgl, setWebgl] = useState(hasWebGL);
  const [failed, setFailed] = useState(false);
  const [room, setRoom] = useState(false);
  const [sheet, setSheet] = useState<"" | "board" | "outcome">("");
  const [note, setNote] = useState("");
  const noteTimer = useRef<number | undefined>(undefined);
  const enter = useRef<HTMLButtonElement>(null);
  const onward = useRef<HTMLButtonElement>(null);
  const outcome = useRef<HTMLDivElement>(null);

  const puzzle = useMemo<Puzzle>(() => ({
    id: exercise.id, level: 0, skill: "", title: exercise.title, prompt: exercise.brief, hintsAvailable: 0, hintsUsed: 0, solved, attempts: 0,
    type: "network", data: exercise.data,
  }), [exercise, solved]);
  const puzzles = useMemo(() => [puzzle], [puzzle]);
  const place = useMemo<Room>(() => ({
    id: lesson.id, title: lesson.title, level: 0, role: lesson.role, timeLimitSec: 0, remainingSec: 0, paused: false, pauseLeftSec: 0, puzzles,
    scene: { ...lesson.scene, props: lesson.scene.props.map((p) => (p.type === "install-wall" ? { ...p, puzzleId: puzzle.id } : p)) },
  }), [lesson, puzzles, puzzle.id]);

  const say = (text: string) => {
    setNote(text);
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(""), NOTE_MS);
  };
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  // Cavi e pezzi stanno in useNetwork, che li disegna anche nella stanza; la configurazione solo qui
  const { network, draftOf, aimText, heldText } = useNetwork(puzzles, say, () => setSheet("board"));
  const setWires = (wires: Wires) => draftOf(exercise.id).saveDraft({ answer: null, changes: 0, ...wires });
  const seed = useRef(() => setWires({ links: first.links, mounted: first.mounted }));
  useLayoutEffect(() => seed.current(), []);
  const links = network.links[exercise.id], mounted = network.mounted[exercise.id] ?? first.mounted;
  const build = useMemo<Build>(() => ({ links, mounted, config }), [links, mounted, config]);

  useEffect(() => saveWork(exercise.id, solved ? null : build), [exercise.id, solved, build]);

  const problems = useMemo(() => (checked ? exercise.check(checked) : []), [exercise, checked]);

  /** Il pulsante "Controlla" e la leva del quadro. */
  function check(): boolean {
    const good = exercise.check(build).length === 0;
    setChecked(build);
    setTries(tries + 1);
    if (good) {
      setSolved(true);
      onSolved();
    }
    return good;
  }

  // l'esito compare sotto al pulsante: dev'essere in vista
  useEffect(() => { if (tries) outcome.current?.scrollIntoView({ block: "nearest" }); }, [tries]);
  // riuscito, "Controlla" sparisce; uscendo dalla stanza sparisce il suo pulsante: il fuoco va a quello che si può fare adesso
  const wasRoom = useRef(false);
  useEffect(() => {
    if (solved) (onward.current ?? outcome.current)?.focus({ preventScroll: true });
    else if (wasRoom.current && !room) enter.current?.focus({ preventScroll: true });
    wasRoom.current = room;
  }, [solved, room]);

  function closeSheet() {
    setSheet("");
    setDevice((d) => ({ ...d, jump: false }));
  }
  function leave() {
    closeSheet();
    setRoom(false);
  }

  const noMore = hints === exercise.hints.length;
  const bench = (
    <>
      <p className="ln-brief">{exercise.brief}</p>
      <Workbench data={exercise.data} build={build} device={device} disabled={solved} onWires={setWires} onConfig={setConfig} onDevice={setDevice} />
      {!solved && (
        <div className="ln-actions">
          <button type="button" className="gm-btn gm-primary" onClick={check}>{t.check}</button>
          {exercise.hints.length > 0 && tries >= HINTS_AFTER && (
            <button type="button" className="gm-btn" aria-disabled={noMore} onClick={() => { if (!noMore) setHints(hints + 1); }}>{hints ? t.hintMore : t.hint}</button>
          )}
          {tries >= SOLUTION_AFTER && <button type="button" className="gm-btn" aria-expanded={shown} onClick={() => setShown(!shown)}>{shown ? t.hideSolution : t.solution}</button>}
        </div>
      )}
      <div ref={outcome} tabIndex={-1} className="ln-outcome" role="status">
        {/* key: lo stesso esito due volte di fila si rilegge */}
        {solved ? <p className="ln-ok">{works}</p>
          : problems.length > 0 && <div key={tries} className="ln-problems"><Problems list={problems} stale={checked !== build} t={t} /></div>}
      </div>
      {solved && !room && <div className="ln-actions"><button ref={onward} type="button" className="gm-btn gm-primary" onClick={next.go}>{next.label}</button></div>}
      <div role="status" className="ln-hints">
        {!solved && exercise.hints.slice(0, hints).map((h, i) => <p key={h}><strong>{t.hintN(i + 1)}</strong> {h}</p>)}
      </div>
      {shown && !solved && (
        <section className="ln-solution">
          <h3>{t.solutionTitle}</h3>
          <p>{t.solutionText}</p>
          <StillBoard data={exercise.data} build={exercise.solution} />
        </section>
      )}
    </>
  );

  return (
    <section>
      <h2 ref={titleRef} tabIndex={-1}>{exercise.title}</h2>
      {webgl && !failed ? (
        <div className="ln-enter">
          <button ref={enter} type="button" className="gm-btn" onClick={() => {
            // il browser può aver perso la grafica mentre la pagina era aperta
            if (hasWebGL()) setRoom(true);
            else setWebgl(false);
          }}>{t.enter}</button>
          <p>{t.enterNote}</p>
        </div>
      ) : <p className="co-notice" role={failed ? "alert" : undefined}>{failed ? t.roomFailed : t.noWebgl}</p>}
      {exercise.hints.length === 0 && <p className="ln-brief">{t.noHints}</p>}
      {/* nella stanza lo stesso lavoro si apre nel pannello: qui sotto sarebbe un doppione */}
      {!room && bench}
      {room && (
        <RoomGuard onError={() => { setFailed(true); leave(); }}>
          <Suspense fallback={<p role="status">{t.roomLoading}</p>}>
            <LessonRoom
              room={place} t={t} system={exercise.data.system} solved={solved} works={works} fresh={build.links === start.links && build.mounted === start.mounted}
              network={network} aim={aimText} held={heldText} note={note}
              sheet={sheet} onSheet={setSheet} onCloseSheet={closeSheet} onDevice={(id) => setDevice({ id, jump: true })}
              onCheck={check} onSay={say} onExit={leave}
            >
              {bench}
            </LessonRoom>
          </Suspense>
        </RoomGuard>
      )}
    </section>
  );
}
