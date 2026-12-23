// Fondo di tutto il sito e delle aree con accesso: il corridoio del gioco a luci spente, dietro al contenuto (docs/design.md).
// Finché il 3D non è pronto, o se non può funzionare, al suo posto c'è una foto scurita.
import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { hasWebGL } from "../candidate/webgl";
import type { CorridorWalk } from "../game/engine/OfficeCorridorBackdrop";
import { HERO_IMAGE } from "./landing/games";
import "./siteBackdrop.css";

// Dal file e non da game/engine: l'indice porterebbe con sé tutto il gioco
const Corridor = lazy(() => import("../game/engine/OfficeCorridorBackdrop").then((m) => ({ default: m.OfficeCorridorBackdrop })));

/** La sezione è "arrivata" quando il suo inizio è a questa altezza dello schermo. */
const ARRIVE = 0.4;

/** Porta davanti a cui stare. tops: inizio di ogni sezione [data-door] nella pagina; y: scorrimento, max: quello massimo; view: altezza dello schermo. */
export function doorAt(tops: number[], y: number, view: number, max: number): number {
  if (!tops.length) return y / view;
  // max: le ultime sezioni possono non arrivare mai a quell'altezza, ma in fondo si è all'ultima porta
  const stops = tops.map((top) => Math.max(0, Math.min(top - view * ARRIVE, max)));
  const next = stops.findIndex((s) => s > y);
  if (next === -1) return stops.length - 1;
  if (next === 0) return 0;
  const prev = stops[next - 1];
  return next - 1 + (y - prev) / (stops[next] - prev);
}

/** Nell'editor delle stanze c'è un'anteprima 3D: una scena alla volta, qui resta la foto. */
const PHOTO_ONLY = /^\/company\/rooms\/(new|[^/]+\/edit)$/;

/** Si cammina solo nella home; nelle altre pagine si sta davanti alla prima porta. Chi scorre è .co-app, non la finestra. */
function siteWalk(path: string): CorridorWalk {
  const app = () => document.querySelector<HTMLElement>(".co-app");
  return {
    door() {
      const el = app();
      if (path !== "/" || !el) return 0;
      const y = el.scrollTop;
      const tops = [...el.querySelectorAll("[data-door]")].map((s) => s.getBoundingClientRect().top + y);
      return doorAt(tops, y, el.clientHeight, el.scrollHeight - el.clientHeight);
    },
    subscribe(onChange) {
      const el = app();
      if (path !== "/" || !el) return () => {};
      el.addEventListener("scroll", onChange, { passive: true });
      const sizes = new ResizeObserver(onChange); // sezioni che cambiano altezza senza scorrere
      el.querySelectorAll(":scope > .lp").forEach((page) => sizes.observe(page));
      return () => {
        el.removeEventListener("scroll", onChange);
        sizes.disconnect();
      };
    },
  };
}

class Fallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function SiteBackdrop({ path }: { path: string }) {
  const [stage, setStage] = useState<"photo" | "loading" | "ready">("photo");
  const walk = useMemo(() => siteWalk(path), [path]);
  const onReady = useCallback(() => setStage("ready"), []);
  const onLost = useCallback(() => setStage("photo"), []);

  // three.js si scarica a pagina già caricata: non toglie rete a testi e immagini
  useEffect(() => {
    const start = () => { if (hasWebGL()) setStage("loading"); };
    if (document.readyState !== "complete") {
      window.addEventListener("load", start, { once: true });
      return () => window.removeEventListener("load", start);
    }
    const id = setTimeout(start);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="sb" aria-hidden="true">
      <img src={HERO_IMAGE} alt="" />
      {stage !== "photo" && !PHOTO_ONLY.test(path) && (
        <Fallback>
          <Suspense fallback={null}>
            <div className={`sb-3d${stage === "ready" ? " is-ready" : ""}`}>
              <Corridor walk={walk} onReady={onReady} onLost={onLost} />
            </div>
          </Suspense>
        </Fallback>
      )}
    </div>
  );
}
