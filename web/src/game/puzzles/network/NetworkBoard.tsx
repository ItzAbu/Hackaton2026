import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { NetworkConfig, NetworkData, NetworkLink, NetworkMaterial } from "../../../types/api";
import { addressLines } from "./config";
import { boardLayout, wireRoutes } from "./layout";
import { findTerminal, linkError, linkName, materialName, nodeName, pieceOf, PORT_TAKEN, portTaken, removeLink, terminalName } from "./links";
import { FREE } from "./mounts";
import "../../../candidate/game.css"; // pulsanti gm-*: l'editor delle aziende non carica il gioco
import "./network.css";
import { tr } from "../../text";

const swatch = ({ color, color2 }: NetworkMaterial): CSSProperties =>
  ({ background: color2 ? `repeating-linear-gradient(90deg, ${color} 0 7px, ${color2} 7px 14px)` : color });

const NO_CONFIG: NetworkConfig = {};

/** Schema 2D di una parete di montaggio: si posa toccando due morsetti o con il modulo sotto (tastiera, lettori di schermo). onDevice: tocco su un apparato da configurare; children: la sua scheda, subito sotto lo schema. onPoint: tocco su un punto di fissaggio, libero o con il suo pezzo. */
export function NetworkBoard({ data, links, onChange, disabled = false, config = NO_CONFIG, device, onDevice, onPoint, children }: {
  data: NetworkData; links: NetworkLink[]; onChange: (links: NetworkLink[]) => void; disabled?: boolean;
  config?: NetworkConfig; device?: string; onDevice?: (id: string) => void; onPoint?: (id: string) => void; children?: ReactNode;
}) {
  const [picked, setMaterial] = useState("");
  const [fixed, setFrom] = useState("");
  const [target, setTo] = useState("");
  const [note, setNote] = useState("");
  const [hot, setHot] = useState<number | null>(null);
  // nell'editor delle aziende componenti e materiali possono sparire mentre lo schema è aperto
  const material = data.materials.some((m) => m.id === picked) ? picked : "";
  const from = findTerminal(data, fixed) ? fixed : "", to = findTerminal(data, target) ? target : "";
  const { one, many, first, other } = pieceOf(data.system);

  const layout = useMemo(() => boardLayout(data), [data]);
  const wires = useMemo(() => wireRoutes(layout, links), [layout, links]);
  const { width, height } = layout;
  const place = (b: { x: number; y: number; w: number; h: number }): CSSProperties =>
    ({ left: `${(b.x / width) * 100}%`, top: `${(b.y / height) * 100}%`, width: `${(b.w / width) * 100}%`, height: `${(b.h / height) * 100}%` });

  // tolto un cavo il fuoco va al "Togli" vicino, altrimenti si perde
  const list = useRef<HTMLUListElement>(null);
  const says = useRef<HTMLParagraphElement>(null);
  const refocus = useRef<number | null>(null);
  useEffect(() => {
    if (refocus.current === null) return;
    const buttons = list.current?.querySelectorAll("button");
    (buttons?.[Math.min(refocus.current, buttons.length - 1)] ?? says.current)?.focus();
    refocus.current = null;
  }, [links]);

  function connect(a: string, b: string): boolean {
    if (!material) { setNote(tr("Prendi prima un {0}.", one)); return false; }
    const link = { from: a, to: b, material }, error = linkError(data.system, links, link);
    setNote(error ?? tr("Collegato: {0}.", linkName(data, link)));
    if (error) return false;
    setFrom(""); setTo("");
    onChange([...links, link]);
    return true;
  }
  function tapTerminal(ref: string) {
    if (!material) return setNote(tr("Prendi prima un {0}.", one));
    if (from && from !== ref) return void connect(from, ref);
    if (portTaken(data.system, links, ref)) return setNote(tr(PORT_TAKEN));
    setFrom(from ? "" : ref);
    setNote("");
  }
  function remove(index: number) {
    if (disabled) return;
    setHot(null);
    setNote(tr("Tolto: {0}.", linkName(data, links[index])));
    onChange(removeLink(links, index));
  }

  const guide = !material ? tr("Prendi un {0}, poi tocca i due punti da unire.", one)
    : tr("In mano: {0}. {1}", materialName(data, material), from ? tr("Fissato a {0}: scegli {1}.", terminalName(data, from), other) : tr("Scegli {0}.", first));
  const options = <><option value="">{tr("- scegli -")}</option>{layout.terminals.map((t) => <option key={t.ref} value={t.ref}>{terminalName(data, t.ref)}</option>)}</>;
  const grip = (index: number) => ({
    className: `nb-wire${hot === index ? " nb-hot" : ""}`, onClick: () => remove(index),
    onPointerEnter: () => setHot(index), onPointerLeave: () => setHot(null),
  });
  const look = (id: string) => data.materials.find((m) => m.id === id);

  return (
    <div className="nb">
      <div className="nb-materials" role="group" aria-label={tr("Prendi un {0}", one)}>
        {data.materials.map((m) => (
          <button key={m.id} type="button" className={m.id === material ? "nb-on" : ""} disabled={disabled} aria-pressed={m.id === material}
            onClick={() => { setMaterial(m.id === material ? "" : m.id); setNote(""); }}>
            <i style={swatch(m)} aria-hidden="true" />{m.label}
          </button>
        ))}
      </div>
      <p ref={says} tabIndex={-1} className="nb-says" role="status">{!disabled && [note, guide].filter(Boolean).join(" ")}</p>

      <p className="nb-more" aria-hidden="true" style={{ "--w": `${width}px` } as CSSProperties}>{tr("Lo schema è più largo: scorrilo di lato.")}</p>
      <div className="nb-scroll">
        <div className={`nb-board${data.system === "lan" ? " nb-lan" : ""}`} role="group" aria-label={tr("Schema della parete")} style={{ minWidth: width, maxWidth: `min(${width * 1.4}px, ${(48 * width) / height}dvh)`, aspectRatio: `${width} / ${height}` }}>
          {/* per chi non vede lo schema i cavi sono nell'elenco sotto */}
          <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            {wires.map(({ index, link, d }) => {
              const m = look(link.material);
              return (
                <g key={index} {...grip(index)}>
                  <title>{linkName(data, link)}</title>
                  <path className="nb-hit" d={d} /><path className="nb-gap" d={d} /><path className="nb-edge" d={d} />
                  <path d={d} stroke={m?.color} />
                  {m?.color2 && <path d={d} stroke={m.color2} strokeDasharray="7" />}
                </g>
              );
            })}
            {/* dopo tutti i cavi, così nessuno copre un numero */}
            {wires.map(({ index, at }) => <g key={index} {...grip(index)}><circle cx={at.x} cy={at.y} r={8.5} /><text x={at.x} y={at.y}>{index + 1}</text></g>)}
          </svg>
          {layout.nodes.map(({ node, ...n }) => {
            const point = data.mounts?.findIndex((m) => m.id === node.id) ?? -1, free = node.type === FREE;
            const name = free ? node.label : nodeName(data, node), on = device === node.id;
            const lines = point < 0 ? addressLines(node, config) : [tr("Punto {0}", point + 1)];
            const text = <span style={{ top: `${(n.nameY / n.h) * 100}%` }}>{name}{lines.map((l) => <small key={l}>{l}</small>)}</span>;
            if (onPoint && point >= 0) return <button key={node.id} type="button" className={`nb-node nb-point${free ? " nb-free" : ""}`} style={place(n)} disabled={disabled} aria-label={tr("{0}: scegli il pezzo", [lines[0], data.mounts?.[point].label, name].join(", "))} onClick={() => onPoint(node.id)}>{text}</button>;
            return onDevice && node.fields?.length
              ? <button key={node.id} type="button" className={`nb-node${on ? " nb-on" : ""}`} style={place(n)} aria-pressed={on} aria-label={tr("Configura {0}", [name, ...lines].join(", "))} onClick={() => onDevice(node.id)}>{text}</button>
              : <div key={node.id} className="nb-node" style={place(n)}>{text}</div>;
          })}
          {layout.terminals.map((t) => {
            const joined = links.flatMap((l) => (l.from === t.ref ? [l.to] : l.to === t.ref ? [l.from] : []));
            const on = from === t.ref;
            return (
              <button key={t.ref} type="button" className={`nb-end${on ? " nb-on" : ""}${joined.length ? " nb-joined" : ""}${t.up ? " nb-up" : ""}`} style={place(t)} disabled={disabled} aria-pressed={on}
                aria-label={`${terminalName(data, t.ref)}${joined.length ? tr(", collegato a {0}", joined.map((x) => terminalName(data, x)).join(tr(" e "))) : ""}`}
                onClick={() => tapTerminal(t.ref)}>
                {t.terminal.label}
              </button>
            );
          })}
        </div>
      </div>

      {children}

      <div className="nb-form" role="group" aria-label={tr("Posa un {0} senza usare lo schema", one)}>
        <label>{tr("Da")}<select value={from} disabled={disabled} onChange={(e) => { setFrom(e.target.value); setNote(""); }}>{options}</select></label>
        <label>{tr("A")}<select value={to} disabled={disabled} onChange={(e) => { setTo(e.target.value); setNote(""); }}>{options}</select></label>
        <label>{data.system === "water" ? tr("Tubo") : tr("Cavo")}
          <select value={material} disabled={disabled} onChange={(e) => { setMaterial(e.target.value); setNote(""); }}>
            <option value="">{tr("- scegli -")}</option>
            {data.materials.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </label>
        <button type="button" className="gm-btn" disabled={disabled || !from || !to || !material} onClick={(e) => {
          // il pulsante si spegne: il fuoco riparte dal primo campo
          if (connect(from, to)) e.currentTarget.parentElement?.querySelector("select")?.focus();
        }}>{tr("Collega")}</button>
      </div>

      <p className="nb-count">{links.length === 0 ? tr("Nessun {0} posato.", one) : tr("{0} posati: {1}", many[0].toUpperCase() + many.slice(1), links.length)}</p>
      <ul ref={list} className="nb-list" aria-label={tr("{0} posati", many)}>
        {links.map((l, i) => {
          const m = look(l.material);
          return (
            <li key={`${l.from} ${l.to}`} onPointerEnter={() => setHot(i)} onPointerLeave={() => setHot(null)}>
              <b>{i + 1}</b>
              {m && <i style={swatch(m)} aria-hidden="true" />}
              <span>{linkName(data, l)}</span>
              {!disabled && <button type="button" className="gm-btn gm-small" aria-label={tr("Togli {0}: {1}", i + 1, linkName(data, l))}
                onFocus={() => setHot(i)} onBlur={() => setHot(null)} onClick={() => { refocus.current = i; remove(i); }}>{tr("Togli")}</button>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
