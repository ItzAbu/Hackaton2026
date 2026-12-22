// Caricamento, senza company.css: "page" ha il fondo chiaro del sito, "screen" lascia quello scuro del gioco.
import { BrandLogo } from "./brand/Logo";
import "./loader.css";

export function Loader({ variant = "inline", label = "Caricamento" }: { variant?: "page" | "screen" | "inline"; label?: string }) {
  return (
    <div className={variant === "inline" ? "co-loader" : `co-loader co-loader-${variant}`} role="status" aria-label={label}>
      <div className="co-loader-mark">
        <BrandLogo height={variant === "page" ? 64 : 40} />
        <span className="co-loader-ticks" aria-hidden="true" />
      </div>
    </div>
  );
}
