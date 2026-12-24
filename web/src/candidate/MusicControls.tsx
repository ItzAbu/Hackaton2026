import { useEffect, useState } from "react";
import {
  currentTrackName, getMusicVolume, isMusicMuted, nextTrack, onMusicChange, setMusicMuted, setMusicVolume, startMusic,
} from "../game/audio";
import { SENSITIVITY_MAX, SENSITIVITY_MIN, getSettings, onSettingsChange, setSensitivity } from "../game/engine";
import { tr } from "../game/text";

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
      {muted && <path d="M2 20 L20 2" stroke="var(--se-err)" strokeWidth="3" />}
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
      aria-label={m.muted ? tr("Musica spenta: attiva la musica") : tr("Musica accesa: disattiva la musica")}
      title={m.muted ? tr("Attiva la musica") : tr("Disattiva la musica")}
      className="gm-btn gm-music"
    >
      <NoteIcon muted={m.muted} />
    </button>
  );
}

function SliderRow({ id, label, valueText, children }: { id: string; label: string; valueText: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="gm-row">
        <label htmlFor={id} style={{ fontWeight: 600 }}>{label}</label>
        <span className="gm-num">{valueText}</span>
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
    <section aria-labelledby="settings-title" className="gm-settings">
      <h3 id="settings-title">{tr("Impostazioni")}</h3>
        <SliderRow id="set-sens" label={tr("Sensibilità del mouse")} valueText={sens.toFixed(1)}>
          <input
            id="set-sens"
            type="range"
            min={SENSITIVITY_MIN}
            max={SENSITIVITY_MAX}
            step={0.1}
            value={sens}
            onChange={(e) => setSensitivity(Number(e.target.value))}
            aria-valuetext={sens.toFixed(1)}
            className="gm-range"
          />
        </SliderRow>
        <SliderRow id="set-vol" label={tr("Volume musica")} valueText={`${pct}%`}>
          <input
            id="set-vol"
            type="range"
            min={0}
            max={100}
            step={5}
            value={pct}
            onChange={(e) => m.changeVolume(Number(e.target.value) / 100)}
            aria-valuetext={`${pct}%`}
            className="gm-range"
          />
        </SliderRow>
        <label className="gm-switch">
          <input
            type="checkbox"
            role="switch"
            checked={!m.muted}
            onChange={m.toggleMute}
            className="gm-check"
          />
          <span>{tr("Musica {0}", m.muted ? tr("spenta") : tr("accesa"))}</span>
        </label>
        <div className="gm-row">
          <button className="gm-btn gm-small" onClick={m.next}>{tr("Brano successivo")}</button>
          <span className="gm-soft" aria-live="polite">{m.track ? tr("In riproduzione: {0}", tr(m.track)) : tr("Nessun brano in riproduzione")}</span>
        </div>
    </section>
  );
}
