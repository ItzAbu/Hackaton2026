// "Fatti aiutare dall'IA" sulla singola attività dell'editor. Il risultato è una modifica come le altre: Annulla la toglie.
import { useEffect, useRef, useState } from "react";
import type { Activity } from "../room-editor/types";
import { focusOnMount } from "../ui";
import { AiSource, useAi } from "./AiSource";
import { AiError, type Rewrite } from "./generate";
import { DIFFERS } from "./parse";
import type { How } from "./prompt";
import { Waiting } from "./Waiting";
import "./ai.css";

const ACTIONS: [How, string][] = [["easier", "Più facile"], ["harder", "Più difficile"], ["another", "Un'altra versione"], ["hints", "Scrivi gli aiuti"]];

/** Resta montato anche senza attività in vista: chi guarda un altro arredo non perde la risposta in arrivo, che è già pagata. */
export function AiTools({ activity, point, name, rewrite, onResult }: {
  activity?: Activity; point: string; name: string; rewrite: Rewrite;
  /** false se nel frattempo quell'attività non c'è più o è di un altro tipo */
  onResult: (point: string, change: Partial<Activity>) => boolean;
}) {
  const ai = useAi();
  const ours = ai.source === "ours";
  const [noKey] = useState(!ai.key.value.key); // solo all'inizio: non si deve chiudere mentre si scrive la chiave
  const [run, setRun] = useState<{ name: string; label: string } | null>(null);
  const [last, setLast] = useState<How | null>(null);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const stop = useRef<AbortController | null>(null);
  const deliver = useRef(onResult);
  useEffect(() => { deliver.current = onResult; });
  useEffect(() => () => stop.current?.abort(), []);

  async function start(how: How, label: string) {
    if (run || !activity) return;
    const settings = ai.take();
    if (activity.prompt.trim().length < 10) return setNote({ ok: false, text: "Scrivi prima il testo per il candidato: l'IA parte da quello." });
    if (typeof settings === "string") return setNote({ ok: false, text: settings });
    const now = (stop.current = new AbortController());
    setNote(null);
    setLast(how);
    setRun({ name, label });
    try {
      const { change, check } = await rewrite(activity, how, settings, now.signal);
      if (now.signal.aborted) return;
      setNote(deliver.current(point, change)
        ? { ok: true, text: `${name}: fatto. L'ha scritto un'IA, che può sbagliare: controlla la risposta giusta.${check ? ` Perché è giusta, secondo l'IA: ${check.text}` : ""}${check?.differs ? ` Attenzione: ${DIFFERS}` : ""} Con Annulla torna com'era.` }
        : { ok: false, text: `${name}: nel frattempo l'attività è cambiata e il risultato non è stato usato.` });
    } catch (e) {
      setNote({ ok: false, text: now.signal.aborted ? "Interrotto. L'attività è rimasta com'era." : e instanceof AiError ? e.message : "Qualcosa non ha funzionato. Riprova." });
    } finally {
      setRun(null);
      if (ours) ai.refresh();
    }
  }

  if (!activity || activity.kind === "network") return null;
  return (
    <details className="co-card re-more ai-tools">
      <summary>Fatti aiutare dall'IA</summary>
      <p className="co-muted">
        {ours
          ? `Il testo di questa attività va a Microsoft Azure OpenAI, il servizio che usa la nostra IA. Ogni richiesta conta una creazione: ne ${ai.ours!.left === 1 ? "resta" : "restano"} ${ai.ours!.left} questo mese.`
          : "Il testo di questa attività va al fornitore che hai scelto e i consumi li paghi tu, sul tuo conto."} Non lasciarci nomi o dati di persone.
      </p>
      {run ? <Waiting text={`${run.name}: ${run.label.toLowerCase()}. L'IA sta scrivendo, può volerci un minuto.`} onStop={() => stop.current?.abort()} /> : (
        <div className="co-actions" role="group" aria-label={`IA per: ${name}`}>
          {ACTIONS.map(([how, label]) => <button key={how} ref={how === last ? focusOnMount : undefined} type="button" className="co-btn co-btn-secondary" onClick={() => void start(how, label)}>{label}</button>)}
        </div>
      )}
      {note && <p className={`co-alert ${note.ok ? "co-alert-ok" : "co-alert-err"} co-top`} role={note.ok ? "status" : "alert"}>{note.text}</p>}
      <details className="re-more" open={noKey && !!ai.ours && !ai.usable}>
        <summary>Quale IA usare</summary>
        <AiSource ai={ai} />
      </details>
    </details>
  );
}
