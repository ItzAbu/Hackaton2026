import { useEffect, useState } from "react";
import {
  currentTrackName, getMusicVolume, isMusicMuted, nextTrack, onMusicChange, setMusicMuted, setMusicVolume, startMusic,
} from "../game/audio";
import { SENSITIVITY_MAX, SENSITIVITY_MIN, getSettings, onSettingsChange, setSensitivity } from "../game/engine";
import { INK, MONO, PAPER, SOFT, pxButtonSecondary } from "./pixelStyle";

/** Stato della musica, riletto quando cambia il brano. Muto e volume si rileggono dopo ogni azione locale. */
function useMusicState() {
  const [track, setTrack] = useState(currentTrackName);
  const [muted, setMuted] = useState(isMusicMuted);
  const [volume, setVolume] = useState(getMusicVolume);
  useEffect(() => onMusicChange((n) => setTrack(n)), []);
  return {
    track,
    muted,
    volume,
    toggleMute() {
      const m = !isMusicMuted();
      if (!m) startMusic(); // gesto utente: se non era ancora partita, parte ora
      setMusicMuted(m);
      setMuted(m);
    },
    changeVolume(v: number) {
      setMusicVolume(v);
      setVolume(getMusicVolume());
    },
    next() {
      nextTrack();
      setTrack(currentTrackName());
    },
  };
}

/** Nota musicale con eventuale barra di "muto". SVG fatta a mano. */
function NoteIcon({ muted }: { muted: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
      <path d="M8 4 L18 2 V14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="miter" />
      <path d="M8 4 V16" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <ellipse cx="5.5" cy="16.5" rx="3.5" ry="2.6" fill="currentColor" />
      <ellipse cx="15.5" cy="14.5" rx="3.5" ry="2.6" fill="currentColor" />
      {muted && <path d="M2 20 L20 2" stroke="#ff8a7a" strokeWidth="3" />}
    </svg>
  );
}

/** Piccolo controllo musica per le schermate pre-gioco: icona nota + muto. */
export function MusicToggle() {
  const m = useMusicState();
  return (
    <button
      onClick={m.toggleMute}
      aria-pressed={!m.muted}
      aria-label={m.muted ? "Musica spenta: attiva la musica" : "Musica accesa: disattiva la musica"}
      title={m.muted ? "Attiva la musica" : "Disattiva la musica"}
      style={{
        position: "fixed", top: 52, right: 12, zIndex: 6, width: 44, height: 44, display: "flex",
        alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0,
        background: INK, color: PAPER, border: `3px solid ${PAPER}`, borderRadius: 0, boxShadow: "3px 3px 0 #000",
      }}
    >
      <NoteIcon muted={m.muted} />
    </button>
  );
}

const sliderStyle: React.CSSProperties = { width: "100%", height: 28, accentColor: "#f29a4a", cursor: "pointer", margin: 0 };

function SliderRow({ id, label, valueText, children }: { id: string; label: string; valueText: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 2 }}>
        <label htmlFor={id} style={{ fontWeight: 700 }}>{label}</label>
        <span style={{ fontFamily: MONO, fontWeight: 700, color: PAPER }}>{valueText}</span>
      </div>
      {children}
    </div>
  );
}

/** Sezione "Impostazioni" del menu di pausa. */
export function SettingsSection() {
  const m = useMusicState();
  const [sens, setSens] = useState(() => getSettings().sensitivity);
  useEffect(() => onSettingsChange(() => setSens(getSettings().sensitivity)), []);
  const pct = Math.round(m.volume * 100);

  return (
    <section aria-labelledby="settings-title" style={{ marginTop: 16, paddingTop: 12, borderTop: `2px solid ${SOFT}` }}>
      <h3 id="settings-title" style={{ margin: "0 0 10px", fontSize: 17 }}>Impostazioni</h3>
      <div style={{ display: "grid", gap: 12 }}>
        <SliderRow id="set-sens" label="Sensibilità del mouse" valueText={sens.toFixed(1)}>
          <input
            id="set-sens"
            type="range"
            min={SENSITIVITY_MIN}
            max={SENSITIVITY_MAX}
            step={0.1}
            value={sens}
            onChange={(e) => setSensitivity(Number(e.target.value))}
            aria-valuetext={sens.toFixed(1)}
            style={sliderStyle}
          />
        </SliderRow>
        <SliderRow id="set-vol" label="Volume musica" valueText={`${pct}%`}>
          <input
            id="set-vol"
            type="range"
            min={0}
            max={100}
            step={5}
            value={pct}
            onChange={(e) => m.changeVolume(Number(e.target.value) / 100)}
            aria-valuetext={`${pct}%`}
            style={sliderStyle}
          />
        </SliderRow>
        <label style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 700, cursor: "pointer" }}>
          <input
            type="checkbox"
            role="switch"
            checked={!m.muted}
            onChange={m.toggleMute}
            style={{ width: 22, height: 22, accentColor: "#f29a4a", cursor: "pointer" }}
          />
          <span>Musica {m.muted ? "spenta" : "accesa"}</span>
        </label>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button style={{ ...pxButtonSecondary, padding: "6px 12px" }} onClick={m.next}>Brano successivo</button>
          <span style={{ color: SOFT }} aria-live="polite">{m.track ? `In riproduzione: ${m.track}` : "Nessun brano in riproduzione"}</span>
        </div>
      </div>
    </section>
  );
}
