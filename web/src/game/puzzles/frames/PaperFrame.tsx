import { Header, type FrameProps } from "./common";

/** Foglio A4 appoggiato su un portablocco con la molla metallica. */
export function PaperFrame({ level, title, solvedTag, children, footer }: FrameProps) {
  return (
    <div className="pzf-clip">
      <svg className="pzf-spring" viewBox="0 0 220 56" aria-hidden="true" focusable="false">
        <rect x="14" y="26" width="192" height="26" rx="5" fill="#8a8f98" stroke="#3d4047" strokeWidth="2" />
        <rect x="26" y="30" width="168" height="6" rx="3" fill="#c9ced6" />
        <rect x="70" y="2" width="80" height="32" rx="8" fill="#a9afb9" stroke="#3d4047" strokeWidth="2.5" />
        <rect x="82" y="9" width="56" height="9" rx="4.5" fill="#3d4047" />
        <circle cx="110" cy="42" r="5" fill="#4a4e57" />
        {[28, 44, 160, 176].map((x) => <circle key={x} cx={x} cy="43" r="3" fill="#4a4e57" />)}
      </svg>
      <div className="pzf-sheet">
        <div className="pzf-scroll">
          <Header level={level} title={title} solvedTag={solvedTag} />
          <div className="pz-body">{children}</div>
          <footer className="pz-footer">{footer}</footer>
        </div>
      </div>
    </div>
  );
}
