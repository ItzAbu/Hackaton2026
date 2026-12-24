import { useEffect, useRef, useState } from "react";
import type { NetworkData } from "../../../types/api";
import { pieceOf } from "./links";
import { type Build, hasLinks, mountPiece } from "./mounts";
import { tr } from "../../text";

/** Punti di fissaggio e pezzi da metterci. data: quello dell'enigma; open: punto toccato nello schema, il suo elenco prende il fuoco. */
export function MountList({ data, build, open, onChange, disabled }: {
  data: NetworkData; build: Build; open: { id: string }; onChange: (build: Build) => void; disabled: boolean;
}) {
  const { many } = pieceOf(data.system);
  const root = useRef<HTMLFieldSetElement>(null);
  /** cambio che toglierebbe dei cavi: aspetta la conferma */
  const [asked, setAsked] = useState<{ id: string; type: string } | null>(null);
  const focus = (id: string) => root.current?.querySelector<HTMLElement>(`select[name="${CSS.escape(id)}"]`)?.focus();
  useEffect(() => { if (open.id) focus(open.id); }, [open]);
  useEffect(() => { if (asked) root.current?.querySelector<HTMLElement>(".nb-ask button")?.focus(); }, [asked]);

  const choose = (id: string, type: string) => {
    if (hasLinks(build.links, id)) return setAsked({ id, type });
    onChange(mountPiece(build, id, type));
  };
  const close = (id: string) => { setAsked(null); focus(id); };

  return (
    <fieldset ref={root} className="nb-mounts">
      <legend>{tr("Punti di fissaggio")}</legend>
      {data.mounts?.map((m, i) => (
        <div key={m.id}>
          <label><span><b>{tr("Punto {0}", i + 1)}</b> {m.label}</span>
            <select name={m.id} value={build.mounted[m.id] ?? ""} disabled={disabled} onChange={(e) => choose(m.id, e.target.value)}>
              <option value="">{tr("- libero -")}</option>
              {data.stock?.map((s) => <option key={s.type} value={s.type}>{s.label}</option>)}
            </select>
          </label>
          {asked?.id === m.id && !disabled && (
            <div className="nb-ask" role="alert">
              <p>{tr("Questo pezzo ha dei {0} collegati: se lo cambi si tolgono.", many)}</p>
              <button type="button" className="gm-btn gm-small" onClick={() => { onChange(mountPiece(build, m.id, asked.type)); close(m.id); }}>{tr("Cambia e togli i {0}", many)}</button>
              <button type="button" className="gm-btn gm-small" onClick={() => close(m.id)}>{tr("Lascia com'è")}</button>
            </div>
          )}
        </div>
      ))}
    </fieldset>
  );
}
