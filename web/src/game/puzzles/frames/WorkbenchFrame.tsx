import { Header, type FrameProps } from "./common";

/** Banco da lavoro: piano di legno con striscia degli attrezzi e foglio di lavoro appoggiato. */
export function WorkbenchFrame({ level, title, solvedTag, children, footer }: FrameProps) {
  return (
    <div className="pzf-wbn">
      <div className="pzf-wbn-tools" aria-hidden="true">
        <span className="pzf-tool pzf-t-screw" /><span className="pzf-tool pzf-t-pliers" /><span className="pzf-tool pzf-t-tape" />
      </div>
      <div className="pzf-wbn-sheet">
        <div className="pzf-scroll">
          <Header level={level} title={title} solvedTag={solvedTag} />
          <div className="pz-body">{children}</div>
        </div>
      </div>
      <footer className="pz-footer pzf-wbn-foot">{footer}</footer>
    </div>
  );
}
