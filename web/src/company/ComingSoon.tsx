import type { ReactNode } from "react";
import { Icon } from "./icons";

// Pagina di anteprima disattivata: banner in alto e contenuto non interattivo.
export function ComingSoon({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="co-stack">
      <div className="co-banner" role="status">
        <Icon name="info" label="Informazione" />
        <div>
          <strong>Questa funzione è in sviluppo</strong>
          <p>{intro} L'anteprima qui sotto non è ancora attiva.</p>
        </div>
      </div>
      <div className="co-soon" aria-label={`Anteprima: ${title}`}>
        {children}
      </div>
    </div>
  );
}

export function SoonButton({ children, kind = "secondary" }: { children: ReactNode; kind?: "primary" | "secondary" | "danger" }) {
  return (
    <button type="button" className={`co-btn co-btn-${kind}`} disabled title="Disponibile prossimamente">
      {children}
    </button>
  );
}

export function SoonField({ label, value, type = "text", wide }: { label: string; value?: string; type?: "text" | "area" | "select"; wide?: boolean }) {
  return (
    <label className={`co-field${wide ? " co-field-wide" : ""}`}>
      <span>{label}</span>
      {type === "area" ? (
        <textarea disabled rows={3} defaultValue={value} />
      ) : type === "select" ? (
        <select disabled defaultValue={value}>
          <option>{value}</option>
        </select>
      ) : (
        <input disabled defaultValue={value} />
      )}
    </label>
  );
}
