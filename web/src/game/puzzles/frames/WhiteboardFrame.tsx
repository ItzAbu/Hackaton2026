import { Header, type FrameProps } from "./common";

/** Lavagna bianca con cornice di alluminio e vaschetta dei pennarelli. */
export function WhiteboardFrame({ level, title, solvedTag, children, footer }: FrameProps) {
  return (
    <div className="pzf-wb">
      <span className="pzf-wb-corner pzf-wb-tl" aria-hidden="true" />
      <span className="pzf-wb-corner pzf-wb-tr" aria-hidden="true" />
      <div className="pzf-wb-surface">
        <div className="pzf-scroll">
          <Header level={level} title={title} solvedTag={solvedTag} />
          <div className="pz-body">{children}</div>
        </div>
      </div>
      <div className="pzf-wb-tray">
        <footer className="pz-footer">{footer}</footer>
        <span className="pzf-marker pzf-m-blue" aria-hidden="true" />
        <span className="pzf-marker pzf-m-black" aria-hidden="true" />
        <span className="pzf-marker pzf-m-red" aria-hidden="true" />
      </div>
      <span className="pzf-wb-corner pzf-wb-bl" aria-hidden="true" />
      <span className="pzf-wb-corner pzf-wb-br" aria-hidden="true" />
    </div>
  );
}
