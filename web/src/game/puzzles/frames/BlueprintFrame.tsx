import { Header, type FrameProps } from "./common";

/** Tavolo da disegno: lucido azzurro a quadretti con righello e squadra negli angoli. */
export function BlueprintFrame({ level, title, solvedTag, children, footer }: FrameProps) {
  return (
    <div className="pzf-bp">
      <div className="pzf-bp-ruler" aria-hidden="true" />
      <div className="pzf-bp-sheet">
        <div className="pzf-scroll">
          <Header level={level} title={title} solvedTag={solvedTag} />
          <div className="pz-body">{children}</div>
        </div>
      </div>
      <footer className="pz-footer pzf-bp-foot">{footer}</footer>
    </div>
  );
}
