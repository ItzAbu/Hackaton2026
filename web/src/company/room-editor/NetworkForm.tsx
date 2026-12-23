import type { ComponentType } from "react";
import type { NetworkData, NetworkLink, NetworkSystem } from "../../types/api";
import { TEXT } from "./draft";
import { fieldId } from "./fields";
import { MAX_MATERIALS, SYSTEMS, cellName, networkData, setNode, toggleMaterial } from "./network";
import type { NetworkActivity, NetworkCatalog } from "./types";

/** Componenti, materiali e rete giusta di un impianto. */
export function NetworkForm({ activity: a, path, catalog, onChange, board: Board }: {
  activity: NetworkActivity; path: string; catalog: NetworkCatalog; onChange: (a: NetworkActivity) => void;
  /** pannello di posa dei collegamenti, ancora da scrivere */
  board: ComponentType<{ data: NetworkData; links: NetworkLink[]; disabled: boolean; onChange: (links: NetworkLink[]) => void }>;
}) {
  const parts = catalog.parts.filter((p) => p.system === a.system);
  const materials = catalog.materials.filter((m) => m.system === a.system);
  const used = new Set(a.links.map((l) => l.material));
  const id = (field: string) => fieldId(`${path}.${field}`);

  function chooseSystem(system: NetworkSystem) {
    if (a.nodes.length + a.materials.length > 0 && !window.confirm("Cambiando impianto si tolgono i componenti, i materiali e la rete già posata. Vuoi continuare?")) return;
    onChange({ ...a, system, nodes: [], links: [], materials: [] });
  }

  return (
    <>
      <div role="radiogroup" aria-label="Tipo di impianto" className="re-inline">
        {(Object.keys(SYSTEMS) as NetworkSystem[]).map((s) => (
          <label key={s}>
            <input type="radio" className="co-check" name={id("system")} id={a.system === s ? id("system") : undefined} checked={a.system === s} onChange={() => chooseSystem(s)} />
            {SYSTEMS[s]}
          </label>
        ))}
      </div>

      <h4 id={id("nodes")} tabIndex={-1}>Componenti sulla parete</h4>
      <p className="co-muted">Almeno 2, uno per posto. Il numero conta da sinistra. Se togli o cambi un componente spariscono anche i suoi collegamenti.</p>
      <div className="re-cells">
        {catalog.cells.map((_, cell) => {
          const node = a.nodes.find((n) => n.cell === cell);
          return (
            <div key={cell} className="co-field">
              <label htmlFor={id(`cell.${cell}`)}>{cellName(cell)}</label>
              <select id={id(`cell.${cell}`)} value={node?.type ?? ""} onChange={(e) => onChange(setNode(a, cell, e.target.value))}>
                <option value="">Vuoto</option>
                {parts.map((p) => <option key={p.type} value={p.type}>{p.label}</option>)}
              </select>
              {node && (
                <input aria-label={`Nome sulla parete, ${cellName(cell).toLowerCase()}`} placeholder="Altro nome" maxLength={TEXT.node[1]} autoComplete="off" value={node.label ?? ""}
                  onChange={(e) => onChange({ ...a, nodes: a.nodes.map((n) => (n === node ? { ...n, label: e.target.value || undefined } : n)) })} />
              )}
            </div>
          );
        })}
      </div>

      <h4 id={id("materials")} tabIndex={-1}>Materiali offerti al candidato</h4>
      <p className="co-muted">Da 1 a {MAX_MATERIALS}. Con qualche materiale che non serve la prova è più difficile.</p>
      <div className="re-materials">
        {materials.map((m) => {
          const on = a.materials.includes(m.id);
          return (
            <label key={m.id}>
              <input type="checkbox" className="co-check" checked={on} disabled={used.has(m.id) || (!on && a.materials.length >= MAX_MATERIALS)} onChange={() => onChange(toggleMaterial(a, m.id, catalog))} />
              <i style={{ background: m.color2 ? `linear-gradient(${m.color} 50%, ${m.color2} 50%)` : m.color }} />
              <span>{m.label}{used.has(m.id) && <span className="co-caption co-block">Usato nella rete</span>}</span>
            </label>
          );
        })}
      </div>

      <h4 id={id("links")} tabIndex={-1}>La rete giusta</h4>
      <p className="co-alert"><strong>I collegamenti che posi qui sono la risposta giusta.</strong> Conta quali morsetti sono uniti e con quale materiale, non il percorso. Il candidato trova la parete senza collegamenti.</p>
      {a.nodes.length < 2 || a.materials.length === 0
        ? <p className="co-muted">Prima scegli almeno due componenti e un materiale.</p>
        : <Board data={networkData(a, catalog)} links={a.links} disabled={false} onChange={(links) => onChange({ ...a, links })} />}
    </>
  );
}
