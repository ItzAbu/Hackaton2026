import { useState } from "react";
import { ApiError, type LanguageId, type PlayInfo, type StartResult } from "../types/api";
import type { GameApi } from "../services";
import { OFFICE, OfficeShell, docButton, sectionTitle } from "./OfficeShell";
import { RoomList } from "./RoomList";
import { startMusic } from "../game/audio";
import { MONO } from "./pixelStyle";
import { requestFullscreenNow } from "./fullscreen";

function Key({ x, y, label, w = 34 }: { x: number; y: number; label: string; w?: number }) {
  return (
    <g>
      <rect x={x + 3} y={y + 4} width={w} height={34} fill={OFFICE.ink} />
      <rect x={x} y={y} width={w} height={34} fill={OFFICE.cream} stroke={OFFICE.ink} strokeWidth={3} />
      <text x={x + w / 2} y={y + 23} textAnchor="middle" fontSize={15} fontWeight={700} fontFamily="monospace" fill={OFFICE.ink}>{label}</text>
    </g>
  );
}

function Caption({ x, a, b }: { x: number; a: string; b: string }) {
  return (
    <>
      <text x={x} y={142} textAnchor="middle" fontSize={13} fontWeight={700} fontFamily="system-ui, sans-serif" fill={OFFICE.ink}>{a}</text>
      <text x={x} y={158} textAnchor="middle" fontSize={13} fontFamily="system-ui, sans-serif" fill={OFFICE.soft}>{b}</text>
    </>
  );
}

/** Illustrazione dei comandi: tasti WASD, mouse, mano che indica, tasto Tab. */
function Controls() {
  return (
    <svg
      viewBox="0 0 560 170"
      role="img"
      aria-label="Comandi: WASD o frecce per camminare, mouse per guardare, clic per interagire, Tab per la pausa"
      style={{ width: "100%", maxWidth: 560, display: "block", margin: "8px auto 0", background: OFFICE.cream, border: `2px solid ${OFFICE.ink}` }}
    >
      <Key x={73} y={18} label="W" />
      <Key x={33} y={58} label="A" />
      <Key x={73} y={58} label="S" />
      <Key x={113} y={58} label="D" />
      <Caption x={90} a="WASD / frecce" b="cammina" />

      <g transform="translate(205 14)" stroke={OFFICE.ink} strokeWidth={3}>
        <rect x={0} y={0} width={52} height={80} rx={22} fill={OFFICE.paper} />
        <path d="M0 40 H52 M26 0 V40" fill="none" />
        <path d="M0 22 A22 22 0 0 1 26 0 V40 H0 Z" fill={OFFICE.ochre} />
        <path d="M26 -14 V-4" strokeDasharray="3 3" />
      </g>
      <Caption x={231} a="Mouse" b="guarda intorno" />

      <g transform="translate(325 14)" stroke={OFFICE.ink} strokeWidth={3} strokeLinejoin="round">
        <rect x={16} y={0} width={14} height={44} fill="#f0c9a0" />
        <rect x={6} y={38} width={44} height={40} fill="#f0c9a0" />
        <rect x={-2} y={48} width={10} height={20} fill="#f0c9a0" />
        <rect x={10} y={78} width={34} height={10} fill={OFFICE.ochre} />
      </g>
      <Caption x={355} a="Clic" b="usa l'oggetto" />

      <Key x={437} y={34} label="Tab" w={64} />
      <Caption x={469} a="Tab o P" b="pausa" />
    </svg>
  );
}

export function IntroScreen({ api, token, info, onStarted }: {
  api: GameApi; token: string; info: PlayInfo; onStarted: (s: StartResult, language: LanguageId | undefined, fullscreen: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState<LanguageId | null>(null);

  // solo i ruoli con esercizi di codice scelgono il linguaggio (l'elettricista no)
  const needsLanguage = info.role?.usesLanguages ?? info.languages.length > 0;
  const ready = !needsLanguage || !!language;

  async function start() {
    if (!ready) return;
    startMusic(); // gesto utente (anche in ripresa, quando il consenso era già dato)
    const fs = requestFullscreenNow(); // SINCRONO nel gesto, prima di qualsiasi await
    setBusy(true);
    setError(null);
    try {
      const started = await api.start(token, language ?? undefined);
      // se il browser non lo supporta o lo rifiuta la prova parte senza la regola
      onStarted(started, language ?? undefined, await fs);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Impossibile avviare la partita. Riprova.");
      setBusy(false);
    }
  }

  const disabled = busy || !ready;

  return (
    <OfficeShell kicker="Istruzioni" title="Prima di entrare" role={info.role?.id}>
      <p style={{ margin: "0 0 16px", fontSize: 18 }}>
        Attraversi {info.rooms.length} stanze di difficoltà crescente. In ognuna risolvi gli enigmi per aprire la porta.
      </p>
      <RoomList rooms={info.rooms} />

      <h2 style={sectionTitle}>Comandi</h2>
      <Controls />
      <ul style={{ paddingLeft: 22, margin: "14px 0 0" }}>
        <li>Clicca sulla scena per guardarti intorno, WASD o frecce per camminare.</li>
        <li>Punta un oggetto con il dito e clicca per usarlo.</li>
        <li>Tab (o P) apre la pausa: da lì puoi riprendere, rivedere i comandi o terminare la prova. Esc esce dallo schermo intero.</li>
        <li>Ogni stanza ha il suo tempo, che parte quando entri. Lo scadere non chiude la prova: passi alla stanza successiva.</li>
        {info.role?.id === "elettricista" && (
          <li>Trovi prove teoriche e prove pratiche: collegare fili, scegliere interruttori, usare il multimetro, ordinare le fasi di lavoro.</li>
        )}
        <li>I tentativi sono illimitati, ma errori e aiuti richiesti contano nella valutazione.</li>
        <li>Se ricarichi la pagina, la partita riprende dalla stanza in cui eri.</li>
      </ul>

      <p
        role="note"
        style={{ margin: "16px 0 0", padding: "10px 14px", fontWeight: 700, background: OFFICE.cream, border: `3px solid ${OFFICE.ink}` }}
      >
        La prova si svolge a schermo intero. Se esci dallo schermo intero hai 30 secondi per rientrare, poi la prova termina.
      </p>

      {needsLanguage && (<>
      <h2 style={sectionTitle}>Linguaggio</h2>
      <p id="lang-help" style={{ margin: "0 0 10px" }}>Scegli il linguaggio in cui vuoi gli esercizi con codice.</p>
      <div
        role="radiogroup"
        aria-labelledby="lang-help"
        style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", marginBottom: 8 }}
      >
        {info.languages.map((l) => {
          const on = language === l.id;
          return (
            <button
              key={l.id}
              role="radio"
              aria-checked={on}
              onClick={() => setLanguage(l.id)}
              disabled={busy}
              style={{
                fontFamily: MONO, fontSize: 16, fontWeight: 800, padding: "14px 8px", borderRadius: 0, cursor: "pointer",
                background: on ? OFFICE.ochre : OFFICE.cream, color: OFFICE.ink,
                border: `3px solid ${OFFICE.ink}`,
                boxShadow: on ? `inset 0 0 0 3px ${OFFICE.paper}, inset 0 0 0 6px ${OFFICE.ink}` : `4px 4px 0 ${OFFICE.ink}`,
                transform: on ? "translate(3px, 3px)" : "none",
              }}
            >
              {on ? "\u2713 " : ""}{l.name}
            </button>
          );
        })}
      </div>
      </>)}

      <div style={{ marginTop: 22, paddingTop: 18, borderTop: `2px dashed ${OFFICE.ink}` }}>
        {error && <p role="alert" style={{ color: OFFICE.red, fontWeight: 700, marginTop: 0 }}>{error}</p>}
        {!ready && <p style={{ margin: "0 0 12px", color: OFFICE.soft }}>Scegli il linguaggio per poter iniziare.</p>}
        <button
          style={{ ...docButton, fontSize: 24, padding: "16px 56px", opacity: disabled ? 0.55 : 1, cursor: disabled ? "not-allowed" : "pointer" }}
          onClick={start}
          disabled={disabled}
        >
          {busy ? "Avvio..." : "Inizia"}
        </button>
      </div>
    </OfficeShell>
  );
}
