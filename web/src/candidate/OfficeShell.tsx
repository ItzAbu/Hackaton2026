import { Component, useEffect, useMemo, useRef, type ReactNode } from "react";
import { OfficeCorridorBackdrop, SiteCorridorBackdrop } from "../game/engine";
import { hasWebGL } from "./webgl";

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
  const heading = useRef<HTMLHeadingElement>(null);
  // il contenitore che scorre è lo stesso tra una schermata e l'altra: senza questo si arriva a metà pagina
  useEffect(() => {
    // se il fuoco è già nel foglio l'ha messo la schermata (ritorno dalla prova): non va rubato,
    // nemmeno quando in sviluppo React riesegue l'effetto
    if (heading.current?.parentElement?.contains(document.activeElement)) return;
    const page = heading.current?.closest(".gm-page");
    if (page) page.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [title]);
  return (
    <div className="gm-stage">
      <OfficeBackdrop role={role} />
      <article className="gm-doc">
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        {children}
      </article>
    </div>
  );
}
