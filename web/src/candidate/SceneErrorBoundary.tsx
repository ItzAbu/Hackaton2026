import { Component, type ReactNode } from "react";
import { tr } from "../game/text";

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
      // zIndex 0: barra, pausa e avvisi restano sopra
      <div role="alert" className="gm-alert" style={{ position: "absolute", zIndex: 0 }}>
        <h1>{tr("La stanza non si è caricata")}</h1>
        <p>{tr("Si è verificato un problema con la grafica 3D. Il tempo e le risposte sono salvati sul server: ricarica la pagina per riprendere, anche senza 3D.")}</p>
        {import.meta.env.DEV && <pre style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>{this.state.error.message}</pre>}
        <button className="gm-btn gm-primary" onClick={() => location.reload()}>{tr("Ricarica")}</button>
      </div>
    );
  }
}
