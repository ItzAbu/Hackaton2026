// Caricamento: "screen" non usa company.css (per App.tsx e il gioco); "page" ha lo sfondo delle pagine di accesso.
import { AuthBackdrop } from "./AuthBackdrop";
import { BrandLogo } from "./brand/Logo";
import "./loader.css";

export function Loader({ variant = "inline", label = "Caricamento" }: { variant?: "page" | "screen" | "inline"; label?: string }) {
  const page = variant === "page";
  return (
    <div className={page ? "co-auth co-loader-page" : variant === "screen" ? "co-loader co-loader-screen" : "co-loader"} role="status" aria-label={label}>
      {page && <AuthBackdrop />}
      <div className="co-loader-mark">
        <span className="co-loader-glow" aria-hidden="true" />
        <BrandLogo height={page ? 64 : 40} />
      </div>
    </div>
  );
}
