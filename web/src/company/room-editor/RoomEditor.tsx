import { useEffect, useState, type ReactNode } from "react";
import { AiTools } from "../ai/AiTools";
import type { Rewrite } from "../ai/generate";
import { skillName } from "../format";
import { ActivityForm } from "./ActivityForm";
import { ActivityPreview } from "./ActivityPreview";
import { CopyActivity, type OtherRooms } from "./CopyActivity";
import {
  KINDS, TEXT, activityProblems, countActivities, draftProblems, estimatedMin, fieldLabel, isBlank, kindsOf, losesAnswer, mergeProblems,
  placeOf, propName, setActivity, setEnvironment, setProp, toKind,
} from "./draft";
import { TextBox, fieldId } from "./fields";
import { FloorPlan } from "./FloorPlan";
import { placeOfChange } from "./history";
import { SkillSpread, TrialCard, type Trial } from "./LastStep";
import type { Activity, ActivityKind, DraftProblem, RoomDraft, RoomEnvironment } from "./types";
import "./room-editor.css";

export interface RoomEditorProps {
  environments: RoomEnvironment[];
  draft: RoomDraft;
  /** Esito del controllo del server su questa bozza; null finché non è arrivato, e intanto non si pubblica. */
  problems: DraftProblem[] | null;
  /** Esiti di controllo, salvataggio e pubblicazione, sopra i pulsanti. */
  notice?: ReactNode;
  onChange: (draft: RoomDraft) => void;
  onSave: () => void;
  onPublish: () => void;
  onPreview: () => void;
  saving: boolean;
  /** La versione in pagina è già pubblicata e senza modifiche: non c'è niente da salvare o pubblicare. */
  published?: boolean;
  /** bozze a cui portano Annulla e Ripeti, tenute da chi usa l'editor */
  history: { previous?: RoomDraft; next?: RoomDraft; undo: () => void; redo: () => void };
  /** altre stanze dell'azienda da cui copiare un'attività */
  others?: OtherRooms;
  /** riscrive un'attività con l'IA dell'azienda; senza, i pulsanti non ci sono */
  rewrite?: Rewrite;
  /** ultima prova fatta nell'anteprima */
  trial?: Trial | null;
}

const STEPS = ["Ambiente", "Arredi", "Attività", "Controlli"];
const INTRO = [
  ["Dove si svolge la prova?", "Scegli un ambiente già pronto. Tu decidi gli arredi e le attività."],
  ["Che cosa c'è nella stanza?", "La stanza è vista dall'alto. Scegli un punto e poi l'arredo. I punti sono fissi, così porta e passaggio restano liberi."],
  ["Che cosa deve fare il candidato?", "Scegli un arredo e assegnagli un'attività. Nell'anteprima provi quello che vede il candidato."],
  ["Controlla e pubblica", "Controlliamo che i campi siano compilati. Che la risposta indicata sia davvero quella giusta lo verifichi tu."],
];
const TITLE = "heading";

/** Editor di una stanza dell'azienda. Non chiama il server: riceve la bozza e avvisa chi lo usa. */
export function RoomEditor({ environments, draft, problems, notice, onChange, onSave, onPublish, onPreview, saving, published = false, history, others, rewrite, trial = null }: RoomEditorProps) {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [said, setSaid] = useState("");
  const [fixing, setFixing] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ path: string } | null>(null);

  // dopo il disegno: il campo può essere appena comparso. Se non c'è si risale al contenitore, poi al titolo del passo
  useEffect(() => {
    if (!focus) return;
    let el: HTMLElement | null = null;
    for (let p = focus.path; p && !el; p = p.slice(0, Math.max(0, p.lastIndexOf(".")))) el = document.getElementById(fieldId(p));
    (el ?? document.getElementById(fieldId(TITLE)))?.focus();
  }, [focus]);

  // Dentro un campo di testo vale l'annulla del browser; nell'anteprima (un dialog) la bozza non si tocca
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (!(e.ctrlKey || e.metaKey) || e.altKey || (key !== "z" && key !== "y")) return;
      if (e.target instanceof Element && e.target.closest('textarea, input:not([type="checkbox"], [type="radio"]), dialog')) return;
      e.preventDefault();
      travel(key === "y" || e.shiftKey ? "redo" : "undo");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /** Annulla o ripete un passo e mostra il punto della bozza che è cambiato. */
  function travel(way: "undo" | "redo") {
    const target = way === "undo" ? history.previous : history.next;
    if (!target) return;
    const place = placeOfChange(draft, target);
    history[way]();
    setStep(place.step);
    if (place.point) setPicked(place.point);
    setConfirmed(false);
    setFixing(null);
    setSaid(`${way === "undo" ? "Modifica annullata" : "Modifica ripetuta"}. Passo ${place.step + 1}: ${STEPS[place.step]}.`);
  }

  const env = environments.find((e) => e.id === draft.environment);
  const point = env?.points.find((p) => p.id === picked) ?? env?.points[0];
  const usable = draft.items.filter((i) => i.activity || kindsOf(env, i).length > 0);
  const current = usable.find((i) => i.point === picked) ?? usable.find((i) => i.activity) ?? usable[0];
  const path = current ? `items.${draft.items.indexOf(current)}.activity` : "";
  const kind = current?.activity?.kind;

  /** Ogni modifica passa da qui: un'attività sparisce solo dopo una conferma, e i contenuti cambiati si confermano di nuovo. */
  function change(next: RoomDraft, question = ""): boolean {
    if (countActivities(next) < countActivities(draft) && !window.confirm(question)) return false;
    setConfirmed(false);
    setFixing(null);
    onChange(next);
    return true;
  }

  function go(to: number) {
    setStep(to);
    setFixing(null);
    setFocus({ path: TITLE });
  }

  function fix(p: DraftProblem) {
    const place = placeOf(p.path, draft);
    setStep(place.step);
    if (place.point) setPicked(place.point);
    setFixing(named(p));
    setFocus({ path: p.path });
  }

  function chooseEnvironment(next: RoomEnvironment) {
    const kept = setEnvironment(draft, next);
    const lost = countActivities(draft) - countActivities(kept);
    const gone = draft.items.length - kept.items.length;
    if (change(kept, `In "${next.name}" ${lost === 1 ? "un'attività non è adatta e va persa" : `${lost} attività non sono adatte e vanno perse`}. Vuoi cambiare ambiente?`)) {
      setSaid(gone > 0 ? `Ambiente ${next.name}. Arredi tolti perché qui non ci sono: ${gone}.` : `Ambiente ${next.name}.`);
    }
  }

  function chooseProp(prop: string) {
    if (!env || !point) return;
    const old = draft.items.find((i) => i.point === point.id)?.activity;
    change(setProp(draft, env, point.id, prop), `L'attività "${old?.title.trim() || (old && KINDS[old.kind].name)}" non è adatta a questa scelta e va persa. Vuoi continuare?`);
  }

  function chooseKind(value: ActivityKind | "") {
    if (!current) return;
    const old = current.activity;
    if (value && old && losesAnswer(old, value) && !window.confirm("Cambiando tipo di attività si perde la risposta giusta già scritta. Vuoi continuare?")) return;
    change(setActivity(draft, current.point, value ? toKind(value, old) : undefined), "L'attività di questo arredo va persa. Vuoi toglierla?");
    setPicked(current.point);
  }

  function copy(activity: Activity): boolean {
    if (!current) return false;
    if (current.activity && !isBlank(current.activity) && !window.confirm("L'attività di questo arredo viene sostituita dalla copia. Vuoi continuare?")) return false;
    change(setActivity(draft, current.point, structuredClone(activity)));
    setPicked(current.point);
    setSaid(`Attività copiata: ${activity.title || KINDS[activity.kind].name}.`);
    return true;
  }

  /** Il risultato dell'IA può arrivare quando si sta guardando altro: si applica alla bozza di adesso. */
  function applyAi(at: string, part: Partial<Activity>): boolean {
    const now = draft.items.find((i) => i.point === at)?.activity;
    if (!now || (part.kind && part.kind !== now.kind)) return false;
    return change(setActivity(draft, at, { ...now, ...part } as Activity));
  }

  const estimate = estimatedMin(draft);
  const all = mergeProblems(problems ?? [], draftProblems(draft));
  const errors = all.filter((p) => p.level === "error").length;
  /** Messaggio con il nome del campo davanti. */
  const named = (p: DraftProblem): string => {
    const label = fieldLabel(p.path, draft);
    return label ? `${label}: ${p.message[0].toLowerCase()}${p.message.slice(1)}` : p.message;
  };
  /** Arredo a cui si riferisce un problema, es. "2. Scatola di derivazione". */
  const where = (p: DraftProblem): string => {
    const item = draft.items.find((i) => i.point === placeOf(p.path, draft).point);
    return item && env ? `${env.points.findIndex((x) => x.id === item.point) + 1}. ${propName(env, item)}` : "";
  };
  const missing = current?.activity ? activityProblems(current.activity, path) : [];

  return (
    <div className="co-stack re-editor">
      <nav aria-label="Passi">
        <ol className="re-steps">
          {STEPS.map((s, i) => (
            <li key={s} className={i <= step ? "re-done" : undefined}>
              <button type="button" aria-current={i === step ? "step" : undefined} onClick={() => go(i)}><span className="re-n">{i + 1} </span>{s}</button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="re-history" role="group" aria-label="Modifiche">
        {(["undo", "redo"] as const).map((way) => (
          <button key={way} type="button" className="co-btn co-btn-secondary" aria-disabled={!(way === "undo" ? history.previous : history.next)}
            aria-keyshortcuts={way === "undo" ? "Control+Z" : "Control+Y"} title={way === "undo" ? "Ctrl+Z" : "Ctrl+Y"} onClick={() => travel(way)}>
            {way === "undo" ? "Annulla" : "Ripeti"}
          </button>
        ))}
      </div>

      <header>
        <h2 className="co-h2" id={fieldId(TITLE)} tabIndex={-1}>{INTRO[step][0]}</h2>
        <p className="co-lead">{INTRO[step][1]}</p>
      </header>
      {fixing && <p className="co-alert" role="alert"><strong>Da correggere:</strong> {fixing}</p>}

      {step === 0 && (
        <>
          <fieldset className="re-set">
            <legend className="co-sr">Ambiente</legend>
            {environments.length === 0 && <p className="co-muted">Nessun ambiente disponibile.</p>}
            <div className="re-envs">
              {environments.map((e, i) => (
                <label key={e.id} className="re-env">
                  <FloorPlan env={e} items={e.id === draft.environment ? draft.items : []} />
                  <span className="re-env-text">
                    <input type="radio" className="co-check" name="re-environment" checked={e.id === draft.environment} onChange={() => chooseEnvironment(e)}
                      id={(env ? e === env : i === 0) ? fieldId("environment") : undefined} />
                    <strong>{e.name}</strong>
                    <span className="co-caption">{e.description} {e.points.length} punti per gli arredi.</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <section className="co-card" aria-label="Nome e tempo">
            <div className="co-form-grid">
              <label className="co-field">
                <span>Nome della stanza</span>
                <TextBox path="title" max={TEXT.room[1]} value={draft.title} onChange={(title) => change({ ...draft, title })} />
              </label>
              <label className="co-field">
                <span>Tempo massimo</span>
                <select id={fieldId("timeLimitMin")} aria-describedby="re-estimate" value={draft.timeLimitMin} onChange={(e) => change({ ...draft, timeLimitMin: Number(e.target.value) })}>
                  {Array.from({ length: 18 }, (_, i) => i + 3).map((m) => <option key={m} value={m}>{m} minuti</option>)}
                </select>
                <span className="co-caption" id="re-estimate">
                  {estimate
                    ? `Durata stimata delle attività: circa ${estimate} minuti.${estimate > draft.timeLimitMin ? " È più del tempo massimo." : ""}`
                    : "La durata stimata compare quando aggiungi le attività."}
                </span>
              </label>
            </div>
            <p className="co-caption co-top">Il candidato vede il nome e il tempo quando entra nella stanza.</p>
          </section>
        </>
      )}

      {step > 0 && step < 3 && !env && (
        <section className="co-card">
          <p>Prima scegli un ambiente: gli arredi dipendono da quello.</p>
          <div className="co-actions"><button type="button" className="co-btn co-btn-secondary" onClick={() => go(0)}>Scegli l'ambiente</button></div>
        </section>
      )}

      {step === 1 && env && point && (() => {
        const at = draft.items.findIndex((i) => i.point === point.id);
        const prop = draft.items[at]?.prop ?? "";
        return (
          <div className="re-two">
            <div>
              <FloorPlan env={env} items={draft.items} selected={point.id} onSelect={setPicked} />
              <p className="co-caption co-top">Pieno: c'è un arredo. Vuoto: punto libero. La lineetta indica il lato da cui si usa.</p>
            </div>
            <section className="co-card" aria-labelledby={fieldId(`items.${at}`)}>
              <h3 id={fieldId(`items.${at}`)} tabIndex={-1}>Punto {env.points.indexOf(point) + 1}</h3>
              <p className="co-muted">{point.label}</p>
              <div role="radiogroup" aria-labelledby={fieldId(`items.${at}`)} className="re-picks">
                {[{ type: "", name: "Lascia vuoto", kinds: [] }, ...point.props].map((p) => (
                  <label key={p.type}>
                    <input type="radio" className="co-check" name={`re-prop-${point.id}`} checked={prop === p.type} onChange={() => chooseProp(p.type)} />
                    <span>
                      {p.name}
                      {p.type && <span className="co-caption co-block">{p.kinds.length ? `Attività: ${p.kinds.map((x) => KINDS[x].name.toLowerCase()).join(", ")}` : "Solo arredo, senza attività"}</span>}
                    </span>
                  </label>
                ))}
              </div>
            </section>
          </div>
        );
      })()}

      {step === 2 && env && !current && (
        <section className="co-card">
          <p>Non c'è ancora un arredo che può avere un'attività.</p>
          <div className="co-actions"><button type="button" className="co-btn co-btn-secondary" onClick={() => go(1)}>Scegli gli arredi</button></div>
        </section>
      )}

      {step === 2 && env && current && (
        <div className="re-tabs" role="group" aria-label="Arredi con attività">
          {usable.map((i) => (
            <button key={i.point} type="button" aria-pressed={i === current} onClick={() => { setPicked(i.point); setFixing(null); }}>
              <span>{env.points.findIndex((p) => p.id === i.point) + 1}. {propName(env, i)}</span>
              <small>{!i.activity ? "Nessuna attività" : `${KINDS[i.activity.kind].name}: ${activityProblems(i.activity, "").length ? "da completare" : "compilata"}`}</small>
            </button>
          ))}
        </div>
      )}
      {rewrite && (
        <AiTools activity={step === 2 ? current?.activity : undefined} point={current?.point ?? ""} name={env && current ? propName(env, current) : ""} rewrite={rewrite} onResult={applyAi} />
      )}
      {step === 2 && env && current && (
        <div className="re-two">
          <section className="co-card re-form" aria-label={`Attività: ${propName(env, current)}`}>
            <label className="co-field">
              <span>Tipo di attività</span>
              <select id={fieldId(path)} value={kind ?? ""} onChange={(e) => chooseKind(e.target.value as ActivityKind | "")}>
                <option value="">Nessuna attività</option>
                {[...new Set([...kindsOf(env, current), ...(kind ? [kind] : [])])].map((k) => <option key={k} value={k}>{KINDS[k].name}</option>)}
              </select>
            </label>
            <CopyActivity key={current.point} env={env} draft={draft} target={current} others={others} onPick={copy} />
            {current.activity ? (
              <>
                <ActivityForm key={current.point} activity={current.activity} path={path} onSay={setSaid} onFocus={(p) => setFocus({ path: p })}
                  onChange={(a) => change(setActivity(draft, current.point, a))} />
                {missing.length > 0
                  ? <details className="re-missing"><summary>Campi da completare: {missing.length}</summary><ProblemList named={named} problems={missing} onFix={fix} /></details>
                  : <p className="co-alert co-alert-ok">Tutti i campi sono compilati.</p>}
              </>
            ) : <p className="co-muted">Senza attività l'arredo resta nella stanza, ma il candidato non può usarlo.</p>}
          </section>
          {current.activity && <ActivityPreview activity={current.activity} />}
        </div>
      )}

      {step === 3 && (
        <div className="re-two">
          <div className="co-stack">
          <TrialCard draft={draft} trial={trial} published={published} />
          <section className="co-card" aria-labelledby="re-h-problems">
            <h3 id="re-h-problems">Controlli</h3>
            {all.length ? <ProblemList named={named} problems={all} onFix={fix} where={where} /> : <p className="co-top">{problems ? "Non risultano problemi." : "I campi sono compilati."}</p>}
            {!problems && <p className="co-muted co-top" role="status">Controllo in corso...</p>}
            <label className="re-confirm">
              <input type="checkbox" className="co-check" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
              <span>Confermo che le attività riguardano la mansione e non chiedono dati personali, salute, famiglia, età, origine, religione, opinioni politiche o sindacato.</span>
            </label>
          </section>
          </div>
          <section className="co-card" aria-labelledby="re-h-summary">
            <h3 id="re-h-summary">{draft.title.trim() || "Stanza senza nome"}</h3>
            <p className="co-muted">{env?.name ?? "Ambiente da scegliere"}, {draft.timeLimitMin} minuti al massimo{estimate > 0 && `, durata stimata circa ${estimate}`}</p>
            <ul className="co-list co-top">
              {draft.items.map((i) => i.activity && (
                <li key={i.point} className="co-list-row">
                  <span>
                    <strong>{i.activity.title.trim() || "Attività senza titolo"}</strong>
                    <span className="co-caption co-block">{KINDS[i.activity.kind].name}. Arredo: {propName(env, i).toLowerCase()}. {i.activity.skill ? skillName(i.activity.skill) : "Competenza da scegliere"}, livello {i.activity.level}.</span>
                  </span>
                </li>
              ))}
            </ul>
            <SkillSpread draft={draft} />
            <p className="co-notice co-top">Il punteggio della stanza è un supporto alla decisione: decide sempre una persona.</p>
          </section>
        </div>
      )}

      {notice}
      <div className="re-foot">
        {step > 0 && <button type="button" className="co-btn co-btn-secondary" onClick={() => go(step - 1)}>Indietro</button>}
        <button type="button" className="co-btn co-btn-secondary" disabled={saving || published} onClick={onSave}>{saving ? "Salvo..." : "Salva bozza"}</button>
        {step < 3 && <button type="button" className="co-btn co-btn-primary" onClick={() => go(step + 1)}>Avanti: {STEPS[step + 1].toLowerCase()}</button>}
        {step === 3 && (
          <>
            <button type="button" className="co-btn co-btn-secondary" disabled={errors > 0 || !problems} aria-describedby="re-why" onClick={onPreview}>Prova la stanza</button>
            <button type="button" className="co-btn co-btn-primary" disabled={errors > 0 || !problems || !confirmed || saving || published} aria-describedby="re-why" onClick={onPublish}>{published ? "Già pubblicata" : "Pubblica stanza"}</button>
          </>
        )}
      </div>
      {step === 3 && (errors > 0 || !problems || (!confirmed && !published)) && (
        <p className="co-caption" id="re-why">{errors > 0 ? "Per provare o pubblicare la stanza correggi prima gli errori. La bozza si può salvare lo stesso." : !problems ? "Per provare o pubblicare la stanza aspetta la fine del controllo." : "Per pubblicare serve la tua conferma sui contenuti."}</p>
      )}
      <p className="co-sr" role="status" aria-live="polite">{said}</p>
    </div>
  );
}

function ProblemList({ problems, onFix, where, named }: { named: (p: DraftProblem) => string; problems: DraftProblem[]; onFix: (p: DraftProblem) => void; where?: (p: DraftProblem) => string }) {
  return (
    <ul className="co-list re-problems">
      {problems.map((p) => (
        <li key={`${p.path} ${p.message}`} className="co-list-row">
          <span><strong>{p.level === "error" ? "Errore" : "Avviso"}.</strong> {named(p)}{where?.(p) && <span className="co-caption co-block">{where(p)}</span>}</span>
          <button type="button" className="co-btn co-btn-secondary" onClick={() => onFix(p)}>Vai al campo<span className="co-sr">: {named(p)}</span></button>
        </li>
      ))}
    </ul>
  );
}
