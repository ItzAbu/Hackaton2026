import { Component, useMemo, type ReactNode } from "react";
import { OfficeCorridorBackdrop, SiteCorridorBackdrop } from "../game/engine";

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Se il rendering 3D fallisce a runtime resta il fondo pieno. */
class BackdropBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Sfondo delle schermate fuori dalla stanza: corridoio 3D (cantiere per l'elettricista, uffici amministrativi per il contabile, servizio clienti per l'assistenza); senza WebGL, fondo pieno. */
function OfficeBackdrop({ role }: { role?: string }) {
  const webgl = useMemo(() => hasWebGL(), []);
  return (
    <div aria-hidden className="gm-backdrop">
      {webgl && (
        <BackdropBoundary>
          {role === "elettricista" ? <SiteCorridorBackdrop /> : <OfficeCorridorBackdrop look={role === "contabile" ? "archive" : role === "assistenza" ? "support" : "office"} />}
        </BackdropBoundary>
      )}
    </div>
  );
}

/** Foglio agganciato a sinistra, il corridoio resta visibile a destra. */
export function OfficeShell({ title, role, children }: { title: string; role?: string; children: ReactNode }) {
  return (
    <div className="gm-stage">
      <OfficeBackdrop role={role} />
      <article className="gm-doc">
        <h1>{title}</h1>
        {children}
      </article>
    </div>
  );
}
