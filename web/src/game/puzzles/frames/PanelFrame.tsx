import { Header, type FrameProps } from "./common";

/** Sportello del quadro elettrico: lamiera grigia con viti, guida DIN e targhetta gialla. */
export function PanelFrame({ level, title, solvedTag, children, footer }: FrameProps) {
  return (
    <div className="pzf-qe">
      {["tl", "tr", "bl", "br"].map((c) => <span key={c} className={`pzf-screw pzf-screw-${c}`} aria-hidden="true" />)}
      <div className="pzf-qe-rail" aria-hidden="true"><span>⚡ ATTENZIONE: TENSIONE</span></div>
      <div className="pzf-qe-surface">
        <div className="pzf-scroll">
          <Header level={level} title={title} solvedTag={solvedTag} />
          <div className="pz-body">{children}</div>
        </div>
      </div>
      <footer className="pz-footer pzf-qe-foot">{footer}</footer>
    </div>
  );
}
