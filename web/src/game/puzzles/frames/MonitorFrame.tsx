import { useEffect, useState } from "react";
import { Header, type FrameProps } from "./common";

function hhmm(): string {
  return new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}

/** Monitor CRT beige con una finestra in stile generico da sistema operativo di inizio anni 2000 (nessun marchio). */
export function MonitorFrame({ level, title, solvedTag, onClose, children, footer }: FrameProps) {
  const [time, setTime] = useState(hhmm);
  useEffect(() => {
    const t = setInterval(() => setTime(hhmm()), 30000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="pzf-crt">
      <div className="pzf-crt-screen">
        <div className="pzf-desk">
          <div className="pzf-win">
            <div className="pzf-titlebar">
              <span className="pzf-win-title">{title}</span>
              <span className="pzf-win-btns">
                <button type="button" className="pzf-wbtn" aria-label="Riduci a icona (decorativo)" tabIndex={-1}>_</button>
                <button type="button" className="pzf-wbtn" aria-label="Ingrandisci (decorativo)" tabIndex={-1}>□</button>
                <button type="button" className="pzf-wbtn pzf-wclose" aria-label="Chiudi" onClick={onClose}>✕</button>
              </span>
            </div>
            <div className="pzf-menu" aria-hidden="true"><span>File</span><span>Modifica</span><span>Visualizza</span><span>?</span></div>
            <div className="pzf-scroll">
              <Header level={level} title={title} solvedTag={solvedTag} showTitle={false} />
              <div className="pz-body">{children}</div>
              <footer className="pz-footer">{footer}</footer>
            </div>
          </div>
        </div>
        <div className="pzf-taskbar" aria-hidden="true">
          <span className="pzf-task-item">{title}</span>
          <span className="pzf-clock">{time}</span>
        </div>
      </div>
      <div className="pzf-crt-chin" aria-hidden="true"><span className="pzf-led" /></div>
    </div>
  );
}
