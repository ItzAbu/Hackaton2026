import { Header, type FrameProps } from "./common";

/** Terminale del rack: cornice metallica con viti, fondo nero e testo verde. */
export function ConsoleFrame({ level, title, solvedTag, children, footer }: FrameProps) {
  return (
    <div className="pzf-rack">
      {["tl", "tr", "bl", "br"].map((p) => <span key={p} className={`pzf-screw pzf-screw-${p}`} aria-hidden="true" />)}
      <div className="pzf-term">
        <div className="pzf-scroll">
          <p className="pzf-prompt-line" aria-hidden="true">rack-01:~$ ./enigma --livello {level}</p>
          <Header level={level} title={title} solvedTag={solvedTag} />
          <div className="pz-body">{children}</div>
          <footer className="pz-footer">{footer}</footer>
        </div>
      </div>
    </div>
  );
}
