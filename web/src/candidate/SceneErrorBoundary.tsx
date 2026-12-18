import { Component, type ReactNode } from "react";
import { INK, PAPER, SANS } from "./pixelStyle";

/** Se la scena 3D si rompe, mostra un messaggio invece di lasciare la pagina vuota. */
export class SceneErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    if (import.meta.env.DEV) console.error("[scena 3D]", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: INK, fontFamily: SANS }}>
        <div style={{ background: PAPER, color: INK, padding: 24, maxWidth: 460, border: `3px solid ${INK}`, lineHeight: 1.5 }}>
          <h2 style={{ marginTop: 0 }}>La stanza non si è caricata</h2>
          <p>Si è verificato un problema con la grafica 3D. Il tempo e le risposte sono salvati sul server: ricarica la pagina per riprendere.</p>
          {import.meta.env.DEV && <pre style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>{this.state.error.message}</pre>}
          <button onClick={() => location.reload()}>Ricarica</button>
        </div>
      </div>
    );
  }
}
