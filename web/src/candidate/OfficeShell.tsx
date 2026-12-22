import { Component, useMemo, type CSSProperties, type ReactNode } from "react";
import { OfficeCorridorBackdrop, SiteCorridorBackdrop } from "../game/engine";
import { SANS } from "./pixelStyle";

// Palette "ufficio anni 90": crema, ocra, marrone caldo. Testo #2b2118 su carta #fffaf0 = circa 15:1 (AA).
export const OFFICE = {
  cream: "#f3e9cf",
  paper: "#fffaf0",
  ink: "#2b2118",
  soft: "#5b4a38", // su carta circa 8:1
  ochre: "#c98a2b",
  ochreDark: "#8a5a12",
  rule: "#d9c9a3",
  green: "#2f6b3f",
  red: "#9b2d1f",
} as const;

/** Corridoio d'ufficio stilizzato: plafoniere, porte, moquette, leggero pattern a pixel. */
function Corridor() {
  const doors = [
    { x: 150, w: 70, s: 0.55 },
    { x: 320, w: 56, s: 0.42 },
    { x: 440, w: 38, s: 0.3 },
  ];
  return (
    <svg
      aria-hidden
      viewBox="0 0 1200 700"
      preserveAspectRatio="xMidYMid slice"
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", zIndex: 0 }}
    >
      <defs>
        <pattern id="px" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill="#000" opacity="0.045" />
          <rect x="4" y="4" width="4" height="4" fill="#000" opacity="0.045" />
        </pattern>
        <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a8794a" />
          <stop offset="1" stopColor="#7d5532" />
        </linearGradient>
      </defs>
      <rect width="1200" height="700" fill="#e9dcb8" />
      {/* soffitto */}
      <polygon points="0,0 1200,0 760,250 440,250" fill="#f6efd9" />
      {/* parete di fondo */}
      <rect x="440" y="250" width="320" height="170" fill="#d8c38d" />
      <rect x="560" y="300" width="80" height="120" fill="#8a5a12" stroke="#2b2118" strokeWidth="4" />
      <rect x="570" y="310" width="60" height="42" fill="#c98a2b" />
      <circle cx="626" cy="372" r="4" fill="#f3e9cf" />
      {/* moquette */}
      <polygon points="0,700 1200,700 760,420 440,420" fill="url(#floor)" />
      <polygon points="560,420 640,420 760,700 440,700" fill="#6b4a2a" opacity="0.45" />
      {/* pareti laterali */}
      <polygon points="0,0 440,250 440,420 0,700" fill="#e2cf9c" />
      <polygon points="1200,0 760,250 760,420 1200,700" fill="#e2cf9c" />
      <polygon points="0,610 440,405 440,420 0,700" fill="#8a5a12" opacity="0.55" />
      <polygon points="1200,610 760,405 760,420 1200,700" fill="#8a5a12" opacity="0.55" />
      {/* porte sulle pareti */}
      {doors.map((d, i) => {
        const top = 250 - d.x * 0.55 + 40;
        const h = 260 * d.s + 40;
        return (
          <g key={i}>
            <rect x={d.x} y={top + 60 * (1 - d.s)} width={d.w} height={h} fill="#8a5a12" stroke="#2b2118" strokeWidth="4" />
            <rect x={d.x + 8} y={top + 60 * (1 - d.s) + 10} width={d.w - 16} height={h * 0.3} fill="#c98a2b" />
            <rect x={d.x + d.w - 12} y={top + 60 * (1 - d.s) + h * 0.55} width="5" height="9" fill="#f3e9cf" />
            <rect x={1200 - d.x - d.w} y={top + 60 * (1 - d.s)} width={d.w} height={h} fill="#8a5a12" stroke="#2b2118" strokeWidth="4" />
            <rect x={1200 - d.x - d.w + 8} y={top + 60 * (1 - d.s) + 10} width={d.w - 16} height={h * 0.3} fill="#c98a2b" />
            <rect x={1200 - d.x - d.w + 7} y={top + 60 * (1 - d.s) + h * 0.55} width="5" height="9" fill="#f3e9cf" />
          </g>
        );
      })}
      {/* plafoniere */}
      {[
        { y: 40, w: 220 },
        { y: 130, w: 150 },
        { y: 190, w: 96 },
      ].map((l, i) => (
        <g key={i}>
          <rect x={600 - l.w / 2 - 6} y={l.y - 6} width={l.w + 12} height={26} fill="#2b2118" opacity="0.25" />
          <rect x={600 - l.w / 2} y={l.y} width={l.w} height={16} fill="#fffdf2" stroke="#2b2118" strokeWidth="3" />
        </g>
      ))}
      <rect width="1200" height="700" fill="url(#px)" />
    </svg>
  );
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Se il rendering 3D fallisce a runtime si ripiega sul corridoio SVG. */
class BackdropBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Corridor /> : this.props.children;
  }
}

/** Sfondo delle schermate pre-gioco: corridoio 3D con vignetta (cantiere per l'elettricista, uffici amministrativi per il contabile); senza WebGL, corridoio SVG. */
export function OfficeBackdrop({ role }: { role?: string }) {
  const webgl = useMemo(() => hasWebGL(), []);
  if (!webgl) return <Corridor />;
  const site = role === "elettricista";
  return (
    <div aria-hidden style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none", background: site ? "#a59d8c" : "#cdb98f" }}>
      <BackdropBoundary>
        {site ? <SiteCorridorBackdrop /> : <OfficeCorridorBackdrop archive={role === "contabile"} />}
      </BackdropBoundary>
      <div
        style={{
          position: "absolute", inset: 0,
          background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(20,12,4,0.55) 100%)",
        }}
      />
    </div>
  );
}

const cardStyle: CSSProperties = {
  position: "relative",
  zIndex: 1,
  width: "100%",
  maxWidth: 820,
  background: OFFICE.paper,
  color: OFFICE.ink,
  fontFamily: SANS,
  fontSize: 16,
  lineHeight: 1.5,
  border: `3px solid ${OFFICE.ink}`,
  boxShadow: "6px 6px 0 rgba(43,33,24,0.55)",
};

/** Sfondo corridoio + card "documento" in carta con intestazione. */
export function OfficeShell({ kicker, title, role, children }: { kicker: string; title: string; role?: string; children: ReactNode }) {
  return (
    <div style={{ position: "relative", minHeight: "100%", display: "flex", justifyContent: "center", padding: "20px 16px 40px", background: OFFICE.cream }}>
      <OfficeBackdrop role={role} />
      <article style={cardStyle}>
        <header
          style={{
            display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap",
            background: OFFICE.ink, color: OFFICE.cream, padding: "10px 24px", borderBottom: `4px solid ${OFFICE.ochre}`,
          }}
        >
          <span style={{ fontWeight: 700, letterSpacing: 2, fontSize: 13, textTransform: "uppercase" }}>SkillEscape</span>
          <span style={{ fontSize: 13, opacity: 0.9 }}>{kicker}</span>
        </header>
        <div style={{ padding: "24px 28px 28px" }}>
          <h1 style={{ margin: "0 0 12px", fontSize: 34, lineHeight: 1.15, fontWeight: 800, letterSpacing: -0.5 }}>{title}</h1>
          {children}
        </div>
      </article>
    </div>
  );
}

export const sectionTitle: CSSProperties = {
  fontSize: 20, fontWeight: 800, margin: "26px 0 8px", paddingBottom: 4, borderBottom: `2px solid ${OFFICE.ink}`,
};

export const docButton: CSSProperties = {
  fontFamily: SANS, fontSize: 20, fontWeight: 800, padding: "14px 36px", cursor: "pointer",
  background: OFFICE.ink, color: OFFICE.cream, border: `3px solid ${OFFICE.ink}`, borderRadius: 0,
  boxShadow: `4px 4px 0 ${OFFICE.ochre}`,
};
