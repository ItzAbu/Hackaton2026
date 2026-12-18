import { Header, type FrameProps } from "./common";

/** Aspetto originale: i figli restano direttamente nella griglia del pannello. */
export function DefaultFrame({ level, title, solvedTag, children, footer }: FrameProps) {
  return (
    <>
      <Header level={level} title={title} solvedTag={solvedTag} />
      <div className="pzf-scroll">
        <div className="pz-body">{children}</div>
      </div>
      <footer className="pz-footer">{footer}</footer>
    </>
  );
}
