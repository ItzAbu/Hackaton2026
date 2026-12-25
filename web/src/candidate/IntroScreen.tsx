import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ApiError, type LanguageId, type PlayInfo, type StartResult } from "../types/api";
import type { GameApi } from "../services";
import { isDemo, Requests } from "./EndScreen";
import { OfficeShell } from "./OfficeShell";
import { RoomList } from "./RoomList";
import { startMusic } from "../game/audio";
import { escLockSupported, fullscreenSupported, requestFullscreenNow } from "./fullscreen";
import { useTouchMode } from "../game/input/device";
import { endXr, requestXr, useXrSupported } from "../game/engine/xr/xrState";
import { XR_HELP, XR_RULE } from "./xrText";
import { roomsText } from "./roomsText";
import { hasWebGL, NO_WEBGL_TEXT } from "./webgl";
import { RotateHint } from "./RotateHint";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import { tr } from "../game/text";

// la stanza di prova si scarica solo quando si apre
const PracticeRoom = lazy(() => import("./PracticeRoom"));

/** I comandi a tocco, disegnati come appaiono in gioco. */
function ControlsTouch() {
  return (
    <ul className="gm-controls">
      <li>
        <svg width="80" height="80" viewBox="0 0 80 80" aria-hidden><circle cx="40" cy="40" r="38" fill="var(--se-cabinet)" stroke="var(--se-edge)" strokeWidth="2" /><circle cx="40" cy="30" r="16" fill="var(--se-ink)" /></svg>
        <span><b>Joystick</b>{tr("cammina")}</span>
      </li>
      <li>
        <svg width="80" height="60" viewBox="0 0 80 60" aria-hidden fill="none" stroke="var(--se-ink)" strokeWidth="3"><rect x="2" y="2" width="76" height="56" rx="4" stroke="var(--se-edge)" strokeWidth="2" /><path d="M18 30 H62 M52 20 L62 30 L52 40 M28 20 L18 30 L28 40" /></svg>
        <span><b>{tr("Trascina")}</b>{tr("guarda intorno")}</span>
      </li>
      <li>
        <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden><circle cx="36" cy="36" r="35" fill="var(--se-blue)" /><text x="36" y="42" textAnchor="middle" fontSize="18" fontWeight="600" fill="#fff">{tr("Usa")}</text></svg>
        <span><b>{tr("Usa, o tocca l'oggetto")}</b>{tr("interagisci")}</span>
      </li>
      <li><kbd className="gm-key">{tr("Pausa")}</kbd><span><b>{tr("In alto a destra")}</b>{tr("pausa")}</span></li>
    </ul>
  );
}

/** I comandi da computer: tasti, mouse, clic e pausa. */
function Controls() {
  return (
    <ul className="gm-controls">
      <li>
        <span className="gm-wasd" aria-hidden>{["W", "A", "S", "D"].map((k) => <kbd key={k} className="gm-key">{k}</kbd>)}</span>
        <span><b>{tr("WASD o ↑ ↓")}</b>{tr("cammina")}</span>
      </li>
      <li>
        <svg width="50" height="78" viewBox="0 0 50 78" aria-hidden fill="none" stroke="var(--se-ink)" strokeWidth="2.5"><rect x="2" y="2" width="46" height="74" rx="22" /><path d="M25 16 V28" /></svg>
        <span><b>{tr("Mouse o ← →")}</b>{tr("guarda intorno")}</span>
      </li>
      <li>
        <svg width="50" height="78" viewBox="0 0 50 78" aria-hidden fill="none" stroke="var(--se-ink)" strokeWidth="2.5"><path d="M2 32 V24 A22 22 0 0 1 25 2 V32 Z" fill="var(--se-blue)" /><rect x="2" y="2" width="46" height="74" rx="22" /><path d="M2 32 H48 M25 2 V32" /></svg>
        <span><b>{tr("Clic o E")}</b>{tr("usa l'oggetto")}</span>
      </li>
      <li><span aria-hidden><kbd className="gm-key">Tab</kbd> <kbd className="gm-key">P</kbd></span><span><b>{tr("Tab o P")}</b>{tr("pausa")}</span></li>
    </ul>
  );
}

export function IntroScreen({ api, token, info, onStarted }: {
  api: GameApi; token: string; info: PlayInfo; onStarted: (s: StartResult, language: LanguageId | undefined, fullscreen: boolean, flat: boolean) => void;
}) {
  const demo = isDemo(info);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState<LanguageId | null>(null);
  const touch = useTouchMode();
  const xr = useXrSupported();
  const [webgl] = useState(hasWebGL);
  const [practice, setPractice] = useState(false);
  const practiceBtn = useRef<HTMLButtonElement>(null);
  const wasPractice = useRef(false);
  // solo in memoria: non è un dato sul candidato
  const [tried, setTried] = useState(false);
  const startBtn = useRef<HTMLButtonElement>(null);
  const langBox = useRef<HTMLDivElement>(null);
  // prova completata: il focus va su Inizia (o sul linguaggio, se manca); altrimenti torna a chi l'ha aperta
  useEffect(() => {
    if (!practice && wasPractice.current) {
      const next = !tried ? practiceBtn.current : startBtn.current?.disabled ? langBox.current?.querySelector("input") : startBtn.current;
      next?.focus();
    }
    wasPractice.current = practice;
  }, [practice, tried]);
  // senza schermo intero (iPhone) la regola è quella di uscita dall'app o cambio scheda
  const noFullscreen = !fullscreenSupported();

  // solo i ruoli con esercizi di codice scelgono il linguaggio (l'elettricista no)
  const needsLanguage = info.role?.usesLanguages ?? info.languages.length > 0;
  const ready = !needsLanguage || !!language;

  async function start(flat: boolean) {
    if (!ready) return;
    startMusic(); // gesto utente (anche in ripresa, quando il consenso era già dato)
    const fs = requestFullscreenNow(); // SINCRONO nel gesto, prima di qualsiasi await
    setBusy(true);
    setError(null);
    try {
      const started = await api.start(token, language ?? undefined);
      // se il browser non lo supporta o lo rifiuta la prova parte senza la regola
      onStarted(started, language ?? undefined, await fs, flat);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : tr("Impossibile avviare la partita. Riprova."));
      setBusy(false);
    }
  }

  async function startXr() {
    if (!ready) return;
    const session = requestXr(); // SINCRONO nel gesto; niente schermo intero
    startMusic();
    setBusy(true);
    setError(null);
    if (!(await session)) {
      setError(tr("Il visore non ha aperto la sessione VR. Riprova, oppure usa Inizia."));
      setBusy(false);
      return;
    }
    try {
      // true: la regola dei 30 s vale anche uscendo dalla VR
      onStarted(await api.start(token, language ?? undefined), language ?? undefined, true, false);
    } catch (e) {
      endXr();
      setError(e instanceof ApiError ? e.message : tr("Impossibile avviare la partita. Riprova."));
      setBusy(false);
    }
  }

  const disabled = busy || !ready;

  // al posto delle istruzioni: lo sfondo 3D si smonta e resta una sola scena
  if (practice) {
    return (
      <SceneErrorBoundary>
        <Suspense fallback={<div className="gm-alert"><p>{tr("Caricamento della prova...")}</p></div>}>
          <PracticeRoom onExit={(done) => { if (done) setTried(true); setPractice(false); }} />
          <RotateHint />
        </Suspense>
      </SceneErrorBoundary>
    );
  }

  return (
    <OfficeShell title={tr("Prima di entrare")} role={info.role?.id}>
      <p className="gm-lead">{tr("Attraversi {0}. In ognuna risolvi gli enigmi per aprire la porta.", roomsText(info.rooms))}</p>
      <RoomList rooms={info.rooms} />

      {touch && webgl && <p><strong>{tr("Gioca col telefono in orizzontale: ruotalo prima di iniziare.")}</strong></p>}

      {webgl && <h2>{tr("Comandi")}</h2>}
      {webgl && (touch ? <ControlsTouch /> : <Controls />)}

      <h2>{tr("Regole")}</h2>
      <ul className="gm-list">
        <li>{tr("Ogni stanza ha il suo tempo, che parte quando entri. Se scade, passi alla successiva.")}</li>
        <li>{tr("I tentativi sono illimitati, ma errori e aiuti contano nella valutazione.")} {tr("Nelle domande a scelta un errore pesa di più.")}</li>
        <li>{tr("Se ricarichi la pagina la partita riprende, ma il tempo continua a scorrere.")}</li>
      </ul>
      {!demo && <p role="note" className="gm-warn" style={{ marginTop: 14 }}>
        {noFullscreen
          ? tr("Se esci dall'app o cambi scheda hai 30 secondi per tornare, poi la prova termina.")
          : tr("Si gioca a schermo intero. Se esci hai 30 secondi per rientrare, poi la prova termina.")}
      </p>}

      <details className="gm-more">
      <summary>{tr("Altre regole")}</summary>
      <ul className="gm-list">
        <li>
          {touch || !webgl ? tr("Il bottone Pausa") : tr("Tab (o P)")} {tr("apre la pausa: puoi riprendere, rivedere i comandi o terminare la prova. In pausa il tempo continua a scorrere.")}
          {!touch && (noFullscreen ? tr(" Anche Esc apre la pausa.") : escLockSupported() ? tr(" Anche Esc apre la pausa: per uscire dallo schermo intero tienilo premuto.") : tr(" Esc esce dallo schermo intero."))}
        </li>
        {info.role?.id === "elettricista" && (
          <li>{tr("Trovi prove teoriche e prove pratiche: collegare fili, scegliere interruttori, usare il multimetro, ordinare le fasi di lavoro.")}</li>
        )}
        {info.role?.id === "elettricista" && (
          <li>{tr("Alla parete di montaggio, se ci sono pezzi da montare, prendili dal banco accanto e fissali ai punti liberi. Poi prendi il cavo dalla bobina e {0} i due morsetti.", touch ? tr("tocca") : tr("clicca"))}</li>
        )}
        {info.role?.id === "idraulico" && (
          <>
            <li>{tr("Trovi prove teoriche e prove pratiche sugli impianti idraulici: collegare tubi, fare scelte, ordinare le fasi di lavoro.")}</li>
            <li>{tr("Alla parete di montaggio prendi il tubo dalla rastrelliera, poi {0} i due attacchi.", touch ? tr("tocca") : tr("clicca"))}</li>
          </>
        )}
        {info.role?.id === "sistemista" && (
          <>
            <li>{tr("Trovi domande e reti da costruire da zero: colleghi gli apparati, li configuri, provi con il ping e poi consegni.")}</li>
            <li>{tr("All'armadio di rete prendi un cavo, poi {0} le due porte. {1} un apparato per configurarlo.", touch ? tr("tocca") : tr("clicca"), touch ? tr("Tocca") : tr("Clicca"))}</li>
          </>
        )}
        {info.role?.id === "contabile" && (
          <li>{tr("Trovi prove teoriche e prove pratiche: confrontare documenti, compilare il registro, fare i conti con la calcolatrice, ordinare le fasi di una procedura. Nei numeri il punto separa le migliaia e la virgola i decimali.")}</li>
        )}
        {info.role?.id === "assistenza" && (
          <li>{tr("Trovi prove teoriche e prove pratiche: collegare le richieste, confrontare schede e documenti, calcolare importi, ordinare i passi di una procedura. Le regole aziendali che servono sono scritte nel testo. Nei numeri il punto separa le migliaia e la virgola i decimali.")}</li>
        )}
        {info.role?.id === "personalizzato" && (
          <li>{tr("Le attività sono preparate dall'azienda: puoi trovare collegamenti da fare, scelte, calcoli e passaggi da ordinare. Se c'è una parete di montaggio, prendi il cavo o il tubo, poi {0} i due punti da unire. Nei numeri il punto separa le migliaia e la virgola i decimali.", touch ? tr("tocca") : tr("clicca"))}</li>
        )}
      </ul>
      </details>

      {needsLanguage && (<>
      <h2>{tr("Linguaggio")}</h2>
      <p id="lang-help">{tr("Scegli il linguaggio in cui vuoi gli esercizi con codice.")}</p>
      <div ref={langBox} role="radiogroup" aria-labelledby="lang-help" className="gm-langs">
        {info.languages.map((l) => (
          <label key={l.id} className="gm-lang">
            <input type="radio" name="language" value={l.id} checked={language === l.id} onChange={() => setLanguage(l.id)} disabled={busy} />
            {l.name}
          </label>
        ))}
      </div>
      </>)}

      {!webgl && <p role="note" className="gm-warn" style={{ marginTop: 14 }}>{tr(NO_WEBGL_TEXT)}</p>}
      <div className="gm-actions">
        {webgl && <button ref={practiceBtn} className={`gm-btn${tried ? "" : " gm-primary"}`} onClick={() => setPractice(true)} disabled={busy}>{tr("Prova i comandi (il tempo non parte)")}</button>}
        {webgl && <button ref={startBtn} className={`gm-btn${tried ? " gm-primary" : ""}`} onClick={() => void start(false)} disabled={disabled}>
          {busy ? tr("Avvio...") : tr("Inizia")}
        </button>}
        <button className={`gm-btn${webgl ? "" : " gm-primary"}`} onClick={() => void start(true)} disabled={disabled}>{tr("Gioca senza 3D")}</button>
        {xr && webgl && <button className="gm-btn" onClick={startXr} disabled={disabled}>{tr("Entra in VR con il visore")}</button>}
      </div>
      {webgl && <p className="gm-soft">{tr("Senza 3D apri gli enigmi da un elenco, anche solo con la tastiera: stessi enigmi, stesso tempo, stesso punteggio.")}</p>}
      {error && <p role="alert" className="gm-err">{error}</p>}
      {!ready && <p className="gm-soft">{tr("Scegli il linguaggio per poter iniziare.")}</p>}
      {xr && <p className="gm-soft">{tr(XR_HELP)}{!demo && ` ${tr(XR_RULE)}`}</p>}
      {/* il consenso è già dato: chi cambia idea non deve giocare per far cancellare i dati */}
      {!demo && <Requests api={api} token={token} company={info.companyName} kinds={["deletion"]} />}
    </OfficeShell>
  );
}
