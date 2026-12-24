import { useId, useState, type KeyboardEvent, type Ref } from "react";
import type { NetworkConfig, NetworkData, NetworkField } from "../../../types/api";
import { fieldError, maskOf, setField, shownFields, valueOf } from "./config";
import { nodeName } from "./links";
import { tr } from "../../text";

const prefixLabel = (p: string) => `/${p} ${maskOf(+p)}`;
const PREFIXES = Array.from({ length: 23 }, (_, i) => String(i + 8));

/** Scelte di un campo a elenco; undefined = si scrive. */
function choices({ kind, options, value }: NetworkField): { id: string; label: string }[] | undefined {
  if (kind === "choice") return options ?? [];
  if (kind !== "prefix") return undefined;
  const all = value && !PREFIXES.includes(value) ? [value, ...PREFIXES] : PREFIXES;
  return [...(value ? [] : [{ id: "", label: tr("- scegli -") }]), ...all.map((id) => ({ id, label: prefixLabel(id) }))];
}

/** Scheda di un apparato: si sceglie dall'elenco o toccandolo nello schema. */
export function DeviceCard({ data, config, device, onDevice, onChange, disabled, ref }: {
  data: NetworkData; config: NetworkConfig; device: string; onDevice: (id: string) => void;
  onChange: (config: NetworkConfig) => void; disabled: boolean; ref: Ref<HTMLDivElement>;
}) {
  const id = useId();
  // mentre si scrive un indirizzo è per forza incompleto: l'errore aspetta l'uscita dal campo
  const [typing, setTyping] = useState("");
  const nodes = data.nodes.filter((n) => n.fields?.length);
  const node = nodes.find((n) => n.id === device);
  if (nodes.length === 0) return null;
  const fields = node ? shownFields(node, config) : [];
  const fixed = fields.length > 0 && fields.every((f) => f.locked);

  // Invio in un campo chiude la scrittura, non consegna la rete
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || e.ctrlKey || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault();
    e.stopPropagation();
    setTyping("");
  };

  return (
    <div ref={ref} tabIndex={-1} role="group" aria-label={node ? tr("Configurazione di {0}", nodeName(data, node)) : tr("Configurazione")} className="nb-card" onKeyDown={onKeyDown}>
      <label className="nb-field">{tr("Apparato da configurare")}
        <select value={node?.id ?? ""} onChange={(e) => onDevice(e.target.value)}>
          <option value="">{tr("- scegli -")}</option>
          {nodes.map((n) => <option key={n.id} value={n.id}>{nodeName(data, n)}</option>)}
        </select>
      </label>
      {fixed && <p>{tr("Già configurato: puoi leggerlo, non cambiarlo.")}</p>}
      {node && (
        <div className={`nb-fields${fields.every((f) => f.kind === "vlan") ? " nb-ports" : ""}`}>
          {fields.map((f) => (
            <Field key={`${node.id} ${f.id}`} id={`${id}-${f.id}`} field={f} value={valueOf(config, node, f)} disabled={disabled}
              typing={typing === f.id} onTyping={(on) => setTyping(on ? f.id : "")} alone={!fixed}
              onChange={(value) => onChange(setField(config, node, f, value))} />
          ))}
        </div>
      )}
    </div>
  );
}

/** alone: se è fermo lo dice da solo, altrimenti lo dice già la scheda */
function Field({ id, field: f, value, disabled, typing, onTyping, alone, onChange }: {
  id: string; field: NetworkField; value: string; disabled: boolean; typing: boolean; onTyping: (on: boolean) => void; alone: boolean; onChange: (value: string) => void;
}) {
  const list = choices(f), error = typing ? null : fieldError(f, value);
  const note = error || (f.locked && alone) ? `${id}-note` : undefined;
  return (
    <div className={`nb-field${f.id === "mode" ? " nb-wide" : ""}`}>
      <label htmlFor={id}>{f.label}</label>
      {f.locked
        ? <input id={id} type="text" readOnly value={list?.find((o) => o.id === value)?.label ?? value} aria-describedby={note} />
        : list
          ? <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>{list.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
          : (
            <input id={id} type="text" inputMode={f.kind === "ip" ? "decimal" : "text"} autoComplete="off" autoCapitalize="off" spellCheck={false} value={value} disabled={disabled}
              aria-invalid={!!error} aria-describedby={note} onBlur={() => onTyping(false)}
              // le tastiere numeriche italiane del telefono hanno la virgola al posto del punto
              onChange={(e) => { onTyping(true); onChange(e.target.value.replace(/\s/g, "").replace(/,/g, ".").toLowerCase()); }} />
          )}
      {error ? <p id={note} role="alert" className="nb-err">{error}</p> : note && <p id={note}>{tr("Già configurato")}</p>}
    </div>
  );
}
