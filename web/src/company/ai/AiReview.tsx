// Riepilogo delle stanze scritte dall'IA, con la risposta giusta segnata. Tutto è testo: React non interpreta HTML.
import { useEffect, useState } from "react";
import { plainNumber } from "../../game/puzzles/number";
import { api } from "../api";
import { skillName } from "../format";
import { KINDS, estimatedMin, propName } from "../room-editor/draft";
import type { Activity, DraftProblem, RoomEnvironment } from "../room-editor/types";
import { DIFFERS, type AiRoom, type Check } from "./parse";

export function AiReview({ rooms, environments, saved }: { rooms: AiRoom[]; environments: RoomEnvironment[]; saved: Record<number, string> }) {
  return rooms.map((room, i) => <RoomCard key={i} n={i + 1} room={room} env={environments.find((e) => e.id === room.draft?.environment)} saved={!!saved[i]} />);
}

function RoomCard({ n, room: { draft, checks, fixed, lost }, env, saved }: { n: number; room: AiRoom; env?: RoomEnvironment; saved: boolean }) {
  const [problems, setProblems] = useState<DraftProblem[]>([]);
  useEffect(() => {
    let alive = true;
    // Controllo vero, quello del server. Se non riesce non blocca: lo rifà l'editor prima di pubblicare
    if (draft) api.checkCustomRoom(draft).then((r) => { if (alive) setProblems(r.problems); }, () => {});
    return () => { alive = false; };
  }, [draft]);

  if (!draft) {
    return (
      <section className="co-card" aria-label={`Stanza ${n}`}>
        <h3 className="co-h2">Stanza {n}</h3>
        <p className="co-alert co-alert-err">Questa stanza manca e non verrà salvata. {lost.join(" ")}</p>
      </section>
    );
  }
  const notes = [...new Set([...lost.map((l) => (l.startsWith("Attività ") ? `Scartata. ${l}` : l)), ...problems.map((p) => p.message)])];
  return (
    <section className="co-card" aria-labelledby={`ai-room-${n}`}>
      <h3 className="co-h2" id={`ai-room-${n}`}>{n}. {draft.title}</h3>
      <p className="co-muted">
        {env?.name}, {draft.timeLimitMin} minuti al massimo, durata stimata circa {estimatedMin(draft)}.{saved && <strong> Già salvata tra le bozze.</strong>}
      </p>
      {notes.length > 0 && <div className="co-alert co-top"><p>Da sapere:</p><ul className="co-bullets">{notes.map((t) => <li key={t}>{t}</li>)}</ul></div>}
      <ol className="ai-list">
        {draft.items.map((item) => item.activity && (
          <li key={item.point}>
            <h4>{item.activity.title}</h4>
            <p className="co-caption">{KINDS[item.activity.kind].name}. Arredo: {propName(env, item).toLowerCase()}. {skillName(item.activity.skill)}, livello {item.activity.level}.</p>
            <p>{item.activity.prompt}</p>
            <Solution activity={item.activity} />
            <CheckNote check={checks?.[item.point]} />
            {item.activity.hints.length > 0 && <p className="co-caption">Aiuti: {item.activity.hints.join(" / ")}</p>}
          </li>
        ))}
      </ol>
      {fixed.length > 0 && (
        <details className="re-more ai-more">
          <summary>Che cosa abbiamo sistemato ({fixed.length})</summary>
          <ul className="co-bullets">{fixed.map((t) => <li key={t}>{t}</li>)}</ul>
        </details>
      )}
    </section>
  );
}

function CheckNote({ check }: { check?: Check }) {
  if (!check) return null;
  return (
    <>
      <p className="co-caption">Perché è giusta, secondo l'IA: {check.text}</p>
      {check.differs && <p className="co-alert"><strong>Da rileggere:</strong> {DIFFERS}</p>}
    </>
  );
}

function Solution({ activity: a }: { activity: Activity }) {
  if ("options" in a) {
    return (
      <ul className="ai-answer">
        {a.options.map((o, i) => <li key={o} className={i === a.correct ? "ai-right" : undefined}>{o}{i === a.correct && <> <strong>Risposta giusta</strong></>}</li>)}
      </ul>
    );
  }
  if ("pairs" in a) {
    return (
      <>
        <p className="ai-label">Abbinamenti giusti</p>
        <ul className="ai-answer">{a.pairs.map((p) => <li key={p.left} className="ai-pair"><span>{p.left}</span><span>{p.right}</span></li>)}</ul>
      </>
    );
  }
  if ("steps" in a) {
    return (
      <>
        <p className="ai-label">Ordine giusto</p>
        <ol className="ai-answer ai-steps">{a.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      </>
    );
  }
  if (!("value" in a) || a.value === null) return null;
  return <p className="ai-label">Risposta giusta: {plainNumber(a.value)} {a.unit}{a.tolerance > 0 && `, con tolleranza ${plainNumber(a.tolerance)}`}</p>;
}
