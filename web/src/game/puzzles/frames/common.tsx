import type { ReactNode } from "react";

/** Proprietà comuni a tutte le cornici: la cornice decide solo l'aspetto, il contenuto arriva dal pannello. */
export interface FrameProps {
  level: number;
  title: string;
  solvedTag: boolean;
  onClose: () => void;
  /** prompt, input, aiuti ed esito */
  children: ReactNode;
  /** bottoni Aiuto / Invia / Chiudi */
  footer: ReactNode;
}

export function Header({ level, title, solvedTag, showTitle = true }: Pick<FrameProps, "level" | "title" | "solvedTag"> & { showTitle?: boolean }) {
  return (
    <header>
      <p className="pz-level">LIVELLO {level}</p>
      {showTitle && <h2 className="pz-title">{title}</h2>}
      {solvedTag && <span className="pz-tag">✓ Già risolto</span>}
    </header>
  );
}
