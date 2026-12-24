import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, api, companyId, getToken } from "../api";
import { roomsCount } from "../customGames";
import type { RoomEnvironment } from "../room-editor/types";
import "../room-editor/room-editor.css";
import { Link, navigate, useLeaveGuard } from "../router";
import { ErrorBox, Loader, Progress, focusOnMount } from "../ui";
import { AiReview } from "./AiReview";
import { AiSource, creations, useAi } from "./AiSource";
import { AiError, generateRooms, type Progress as Written } from "./generate";
import type { AiRoom } from "./parse";
import { LEVELS, type AiLevel, type AiRequest } from "./prompt";
import { saveRooms } from "./save";
import { Waiting } from "./Waiting";
import "./ai.css";

/** Lavoro in corso: resta in questa scheda, perché le stanze scritte sono già costate. La chiave non c'è. */
interface Work {
  request: AiRequest;
  rooms: AiRoom[] | null;
  saved: Record<number, string>;
  /** c'è già stato un salvataggio, riuscito o no */
  tried: boolean;
}
const NEW: Work = { request: { role: "", skills: "", level: "principiante", minutes: 10, count: 3 }, rooms: null, saved: {}, tried: false };

const workKey = () => `ai-rooms:${companyId()}`;
function loadWork(): Work {
  try {
    return { ...NEW, ...(JSON.parse(sessionStorage.getItem(workKey()) ?? "null") as Work | null) };
  } catch {
    return NEW;
  }
}

/** Le stanze prendono il posto di un modulo lungo: si parte dal titolo, non da metà elenco */
const focusTop = (el: HTMLElement | null): void => el?.focus();

/** "Crea con l'IA": l'azienda descrive un ruolo, la nostra IA o il modello che paga lei scrive le stanze, qui si salvano come bozze. */
export function AiPage() {
  const [environments, setEnvironments] = useState<RoomEnvironment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    api.roomEnvironments().then(
      (r) => { if (alive) setEnvironments(r.environments); },
      (e: unknown) => { if (alive) setError(e instanceof Error ? e.message : "Ambienti non disponibili."); },
    );
    return () => { alive = false; };
  }, [attempt]);
  if (error) return <ErrorBox message={error} onRetry={() => { setError(null); setAttempt((n) => n + 1); }} />;
  if (!environments) return <Loader />;
  return <Creator environments={environments} />;
}

function Creator({ environments }: { environments: RoomEnvironment[] }) {
  const [key] = useState(workKey);
  const [work, setWork] = useState(loadWork);
  const [editing, setEditing] = useState(!work.rooms);
  const [written, setWritten] = useState<Written | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<Record<number, string>>({});
  const ai = useAi();
  const ours = ai.source === "ours";
  const left = ai.ours?.left ?? 0;
  const running = useRef<AbortController | null>(null);
  const done = useRef(false);
  const { request, rooms } = work;
  const set = (part: Partial<AiRequest>) => setWork((w) => ({ ...w, request: { ...w.request, ...part } }));

  useEffect(() => {
    if (done.current) return;
    try { sessionStorage.setItem(key, JSON.stringify(work)); } catch { /* spazio finito o negato */ }
  }, [key, work]);
  useEffect(() => () => running.current?.abort(), []);

  const busy = written !== null;
  const pending = rooms?.filter((r, i) => r.draft && !work.saved[i]).length ?? 0;
  // Cambiando pagina il lavoro resta nella scheda; chiudendola no, e allora chiede il browser
  const canLeave = useCallback(() => done.current || !busy || !getToken() || window.confirm("L'IA sta ancora scrivendo. Se esci perdi anche le stanze già pronte: per tenerle premi Interrompi. Vuoi uscire?"), [busy]);
  useLeaveGuard(busy || pending > 0, canLeave);

  async function write(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const settings = ai.take();
    if (typeof settings === "string") return setProblem(settings);
    if (ours && request.count > left) return setProblem(`Per ${roomsCount(request.count)} servono ${creations(request.count)}, ma ne ${left === 1 ? "resta" : "restano"} ${left}. Scegli meno stanze.`);
    const stop = (running.current = new AbortController());
    setProblem(null);
    setWritten({ n: 1, again: false, ready: 0 });
    try {
      const next = await generateRooms(request, environments, settings, stop.signal, (p) => { if (!stop.signal.aborted) setWritten(p); });
      setWork((w) => ({ ...w, rooms: next, saved: {}, tried: false }));
      setFailed({});
      setEditing(false);
    } catch (x) {
      setProblem(stop.signal.aborted
        ? `Interrotto: non è stata creata nessuna stanza. ${ours ? "La creazione già iniziata può restare contata." : "Il fornitore può contare lo stesso il testo già scritto."}`
        : x instanceof AiError ? x.message : "Qualcosa non ha funzionato. Riprova.");
    } finally {
      setWritten(null);
      if (ours) ai.refresh();
    }
  }

  async function save() {
    if (!rooms || saving) return;
    const saved = { ...work.saved };
    setSaving(true);
    setFailed({});
    setWork((w) => ({ ...w, tried: true }));
    try {
      const out = await saveRooms(rooms.map((r) => r.draft), work.saved, work.tried, api, (i, id) => {
        saved[i] = id;
        setWork((w) => ({ ...w, saved: { ...w.saved, [i]: id } }));
      });
      if (Object.keys(out).length === 0) {
        done.current = true;
        try { sessionStorage.removeItem(key); } catch { /* resta fino alla chiusura della scheda */ }
        navigate("/company/rooms");
        return;
      }
      setFailed(out);
    } catch (x) {
      // accesso scaduto: la pagina sta andando al login e il lavoro resta nella scheda
      if (!(x instanceof ApiError)) setFailed({ 0: "Salvataggio non riuscito." });
    }
    setSaving(false);
  }

  if (rooms && !editing) {
    const missing = Object.entries(failed);
    const ok = Object.keys(work.saved).length;
    return (
      <div className="co-stack">
        <header>
          <h2 className="co-h2" tabIndex={-1} ref={focusTop}>Controlla prima di salvare</h2>
          <p className="co-lead">{roomsCount(rooms.filter((r) => r.draft).length)} per: {request.role}</p>
        </header>
        <p className="co-alert">
          <strong>Queste stanze le ha scritte un'IA, che può sbagliare.</strong> Rileggi i testi e controlla che ogni risposta segnata come giusta lo sia davvero: su quella si valutano i candidati.
        </p>
        <AiReview rooms={rooms} environments={environments} saved={work.saved} />
        {missing.length > 0 && (
          <div className="co-alert co-alert-err" role="alert">
            <p>{missing.length === 1 ? "Una stanza non è stata salvata" : `${missing.length} stanze non sono state salvate`}{ok > 0 && ". Le altre sono già tra le tue bozze"}:</p>
            <ul className="co-bullets">{missing.map(([i, why]) => <li key={i}>{rooms[Number(i)].draft?.title}: {why}</li>)}</ul>
          </div>
        )}
        <div>
          <p className="co-caption">Si salvano solo come bozze: nessun candidato le vede finché non le pubblichi tu, dall'editor.</p>
          <div className="co-actions">
            <button type="button" className="co-btn co-btn-primary" disabled={saving} onClick={() => void save()}>
              {saving ? "Salvo..." : ok > 0 || missing.length ? "Salva quelle che mancano" : "Salva come bozze"}
            </button>
            <button type="button" className="co-btn co-btn-secondary" disabled={saving} onClick={() => setEditing(true)}>Cambia la richiesta</button>
            {ok > 0 && <Link to="/company/rooms" className="co-btn co-btn-secondary">Vai alle tue stanze</Link>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <form className="co-stack" onSubmit={(e) => void write(e)}>
      <p className="co-lead">Descrivi il ruolo: un'IA scrive una prima versione delle stanze. Tu la controlli, la correggi e decidi se pubblicarla.</p>
      <fieldset className="ai-set co-stack" disabled={busy}>
        <legend className="co-sr">Richiesta</legend>
        <section className="co-card co-form" aria-labelledby="ai-h-role">
          <h2 className="co-h2" id="ai-h-role">Il ruolo</h2>
          <label className="co-field">
            <span>Ruolo e mansioni</span>
            <textarea value={request.role} onChange={(e) => set({ role: e.target.value })} required minLength={3} maxLength={600}
              placeholder="Esempio: cameriere di sala in un ristorante da 60 coperti. Prende le ordinazioni, serve e fa il conto." aria-describedby="ai-private" />
          </label>
          <label className="co-field">
            <span>Che cosa vuoi provare (facoltativo)</span>
            <textarea className="ai-short" value={request.skills} onChange={(e) => set({ skills: e.target.value })} maxLength={300}
              placeholder="Esempio: fare i conti, dare la precedenza ai tavoli, capire una richiesta" />
          </label>
          <p className="co-caption" id="ai-private">Non scrivere nomi o dati di candidati, dipendenti o clienti: questo testo va al fornitore dell'IA.</p>
          <div className="co-form-grid">
            <label className="co-field">
              <span>Livello</span>
              <select value={request.level} onChange={(e) => set({ level: e.target.value as AiLevel })}>
                {Object.entries(LEVELS).map(([id, l]) => <option key={id} value={id}>{l.label}</option>)}
              </select>
            </label>
            <label className="co-field">
              <span>Quante stanze</span>
              <select value={request.count} onChange={(e) => set({ count: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
            <label className="co-field">
              <span>Tempo di ogni stanza</span>
              <select value={request.minutes} onChange={(e) => set({ minutes: Number(e.target.value) })}>
                {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n} minuti</option>)}
              </select>
              <span className="co-caption">In tutto {request.count * request.minutes} minuti al massimo.</span>
            </label>
          </div>
        </section>
        <section className="co-card co-form" aria-labelledby="ai-h-key">
          <h2 className="co-h2" id="ai-h-key">Quale IA usare</h2>
          <AiSource ai={ai} />
          {ours ? (
            <>
              <p className="co-notice">
                Ciò che scrivi qui sopra va a Microsoft Azure OpenAI, il servizio che usa la nostra IA. Ogni stanza conta una creazione, anche se l'IA deve correggerla. Se l'IA non risponde, non si conta.
              </p>
              <p role="status">
                <strong>{request.count === 1 ? "Serve" : "Servono"} {creations(request.count)}</strong>, ne {left === 1 ? "resta" : "restano"} {left}.
                {request.count > left && <> <button type="button" className="co-btn co-btn-secondary" onClick={() => { set({ count: left }); setProblem(null); }}>Scrivi solo {roomsCount(left)}</button></>}
              </p>
            </>
          ) : ai.ours && (
            <>
              <p className="co-notice">
                Ciò che scrivi qui sopra va al fornitore che hai scelto. I consumi li paghi tu, sul tuo conto presso di lui. Parte un invio per ogni stanza; se una stanza ha errori ne parte un secondo per quella, mai di più.
              </p>
              <p>
                <strong>Non hai una chiave?</strong> Si crea nel tuo conto presso il fornitore, di solito nella pagina delle chiavi API. Oppure <Link to="/company/rooms/new">parti da un modello pronto</Link>: è gratis e non serve nessuna chiave.
              </p>
            </>
          )}
        </section>
      </fieldset>
      {problem && <p className="co-alert co-alert-err" role="alert">{problem} {!busy && "Quello che hai scritto è ancora qui."}</p>}
      {written ? (
        <Waiting text={written.again ? `La stanza ${written.n} aveva qualche errore: chiedo di correggerla.` : `L'IA sta scrivendo la stanza ${written.n} di ${request.count}.`} onStop={() => running.current?.abort()}>
          <p className="ai-progress">Pronte: {written.ready} di {request.count} <Progress value={written.ready} max={request.count} label="Stanze pronte" /></p>
          <p className="co-caption">Può volerci circa un minuto per stanza. {written.ready > 0 && "Se interrompi, quelle pronte restano."}</p>
        </Waiting>
      ) : (
        <div className="co-actions">
          <button type="submit" ref={problem ? focusOnMount : undefined} className="co-btn co-btn-primary">Scrivi le bozze</button>
          {rooms && <button type="button" className="co-btn co-btn-secondary" onClick={() => setEditing(false)}>Torna alle stanze già scritte</button>}
        </div>
      )}
      {rooms && !busy && <p className="co-caption">Le stanze già scritte vengono sostituite solo se la nuova risposta è utilizzabile.</p>}
    </form>
  );
}
