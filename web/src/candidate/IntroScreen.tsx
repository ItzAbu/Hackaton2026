import { useState } from "react";
import { ApiError, type LanguageId, type PlayInfo, type StartResult } from "../types/api";
import type { GameApi } from "../services";
import { Centered } from "../pages/Centered";
import { RoomList } from "./RoomList";
import { INK, PAPER, pxButton, pxTitle } from "./pixelStyle";

function Key({ x, y, label, w = 28 }: { x: number; y: number; label: string; w?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={28} fill="#22304d" stroke="#e8eef8" strokeWidth={3} />
      <text x={x + w / 2} y={y + 19} textAnchor="middle" fontSize={13} fontFamily="monospace" fill="#e8eef8">{label}</text>
    </g>
  );
}

/** Illustrazione pixel dei comandi: WASD/frecce, mouse, mano col dito, Esc. */
function Controls() {
  return (
    <svg viewBox="0 0 440 130" role="img" aria-label="Comandi: WASD o frecce per camminare, mouse per guardare, clic per interagire, Esc per liberare il mouse" style={{ width: "100%", maxWidth: 440, imageRendering: "pixelated", display: "block", margin: "8px auto" }}>
      <Key x={44} y={12} label="W" />
      <Key x={12} y={44} label="A" />
      <Key x={44} y={44} label="S" />
      <Key x={76} y={44} label="D" />
      <text x={60} y={96} textAnchor="middle" fontSize={11} fontFamily="monospace" fill="#9aa8c0">WASD / frecce</text>
      <text x={60} y={110} textAnchor="middle" fontSize={11} fontFamily="monospace" fill="#9aa8c0">cammina</text>

      <rect x={150} y={12} width={40} height={60} fill="#22304d" stroke="#e8eef8" strokeWidth={3} />
      <rect x={150} y={12} width={20} height={26} fill="#f29a4a" stroke="#e8eef8" strokeWidth={3} />
      <line x1={170} y1={12} x2={170} y2={38} stroke="#e8eef8" strokeWidth={3} />
      <text x={170} y={96} textAnchor="middle" fontSize={11} fontFamily="monospace" fill="#9aa8c0">mouse</text>
      <text x={170} y={110} textAnchor="middle" fontSize={11} fontFamily="monospace" fill="#9aa8c0">guarda intorno</text>

      <g transform="translate(250 10)" stroke="#1b1208" strokeWidth={2}>
        <rect x={14} y={0} width={10} height={30} fill="#f2c9a0" />
        <rect x={4} y={26} width={32} height={30} fill="#f2c9a0" />
        <rect x={0} y={34} width={6} height={14} fill="#f2c9a0" />
        <rect x={10} y={56} width={22} height={6} fill="#f29a4a" />
      </g>
      <text x={274} y={96} textAnchor="middle" fontSize={11} fontFamily="monospace" fill="#9aa8c0">dito + clic</text>
      <text x={274} y={110} textAnchor="middle" fontSize={11} fontFamily="monospace" fill="#9aa8c0">usa l'oggetto</text>

      <Key x={350} y={12} label="Esc" w={48} />
      <text x={374} y={64} textAnchor="middle" fontSize={11} fontFamily="monospace" fill="#9aa8c0">libera</text>
      <text x={374} y={78} textAnchor="middle" fontSize={11} fontFamily="monospace" fill="#9aa8c0">il mouse</text>
    </svg>
  );
}

export function IntroScreen({ api, token, info, onStarted }: {
  api: GameApi; token: string; info: PlayInfo; onStarted: (s: StartResult, language: LanguageId) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [language, setLanguage] = useState<LanguageId | null>(null);

  async function start() {
    if (!language) return;
    setBusy(true);
    setError(null);
    try {
      onStarted(await api.start(token, language), language);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Impossibile avviare la partita. Riprova.");
      setBusy(false);
    }
  }

  return (
    <Centered wide>
      <h1 style={pxTitle}>Istruzioni</h1>
      <p style={{ marginTop: 0 }}>Attraversi {info.rooms.length} stanze di difficoltà crescente. In ognuna risolvi gli enigmi per aprire la porta.</p>
      <RoomList rooms={info.rooms} />

      <h2 style={{ fontSize: 16, margin: "18px 0 0" }}>Comandi</h2>
      <Controls />
      <ul style={{ paddingLeft: 20, margin: "0 0 12px" }}>
        <li>Clicca sulla scena per muoverti, WASD o frecce per camminare, mouse per guardarti intorno.</li>
        <li>Punta un oggetto con il dito e clicca per usarlo.</li>
        <li>Esc (o Tab, o P) apre la pausa: da lì puoi riprendere, rivedere i comandi o terminare la prova. Il tempo continua a scorrere.</li>
        <li>Ogni stanza ha il suo tempo, che parte quando entri. Lo scadere non chiude la prova: passi alla stanza successiva.</li>
        <li>I tentativi sono illimitati, ma errori e aiuti richiesti contano nella valutazione.</li>
        <li>Se ricarichi la pagina, la partita riprende dalla stanza in cui eri.</li>
      </ul>

      <h2 style={{ fontSize: 17, margin: "18px 0 4px" }}>Linguaggio</h2>
      <p id="lang-help" style={{ margin: "0 0 8px" }}>Scegli il linguaggio in cui vuoi gli esercizi con codice</p>
      <div role="radiogroup" aria-labelledby="lang-help" style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", marginBottom: 16 }}>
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
                ...pxButton, padding: "12px 8px", fontSize: 16,
                background: on ? "#f29a4a" : INK, color: on ? "#1b1208" : PAPER,
                border: `3px solid ${on ? "#000" : PAPER}`, outline: on ? `3px solid ${PAPER}` : "none",
              }}
            >
              {on ? "\u2713 " : ""}{l.name}
            </button>
          );
        })}
      </div>
      {error && <p role="alert" style={{ color: "var(--err)" }}>{error}</p>}
      {!language && <p style={{ margin: "0 0 8px" }}>Scegli il linguaggio per poter iniziare.</p>}
      <button style={pxButton} onClick={start} disabled={busy || !language}>{busy ? "Avvio..." : "Inizia"}</button>
    </Centered>
  );
}
