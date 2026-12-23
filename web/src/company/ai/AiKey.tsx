// Fornitore, modello e chiave dell'azienda: le stesse impostazioni della guida, solo in questo browser.
import { useState } from "react";
import { BYOK_ROUTERS, clearByok, loadByok, saveByok, type ByokSettings } from "../../agentic/byok";

const empty = (router: string): ByokSettings => ({ router, model: "", key: "" });

export function useKey() {
  const [value, setValue] = useState(() => loadByok() ?? empty(BYOK_ROUTERS[0].url));
  /** Impostazioni pronte per una chiamata, o che cosa manca. */
  const take = (): ByokSettings | string => {
    const byok = { router: value.router, model: value.model.trim(), key: value.key.trim() };
    if (!byok.model) return "Scrivi il nome del modello.";
    if (!byok.key) return "Manca la chiave del fornitore.";
    // fuori da questi caratteri il browser non riesce a spedirla
    if (!/^[\x21-\x7e]+$/.test(byok.key)) return "La chiave contiene spazi o caratteri non validi. Copiala di nuovo.";
    try { saveByok(byok); } catch { /* il browser non salva: vale per questa pagina */ }
    return byok;
  };
  return { value, setValue, take };
}
export type KeyState = ReturnType<typeof useKey>;

export function AiKey({ state: { value, setValue } }: { state: KeyState }) {
  const [forgotten, setForgotten] = useState(false);
  const set = (part: Partial<ByokSettings>) => { setForgotten(false); setValue({ ...value, ...part }); };
  const listed = BYOK_ROUTERS.some((r) => r.url === value.router);

  /** La chiave di un fornitore non deve arrivare a un altro: cambiando si svuota, tornando a quello salvato si ritrova. */
  function changeRouter(router: string) {
    const saved = loadByok();
    setForgotten(false);
    setValue(saved?.router === router ? saved : empty(router));
  }
  function forget() {
    try { clearByok(); } catch { return; }
    setValue(empty(value.router));
    setForgotten(true);
  }

  return (
    <>
      <div className="co-form-grid">
        <label className="co-field">
          <span>Fornitore</span>
          <select value={value.router} onChange={(e) => changeRouter(e.target.value)}>
            {BYOK_ROUTERS.map((r) => <option key={r.url} value={r.url}>{r.label}</option>)}
            {!listed && <option value={value.router}>{value.router}</option>}
          </select>
        </label>
        <label className="co-field">
          <span>Modello</span>
          <input value={value.model} onChange={(e) => set({ model: e.target.value })} autoComplete="off" spellCheck={false} />
          <span className="co-caption">Il nome esatto, come lo scrive il fornitore.</span>
        </label>
        <label className="co-field">
          <span>Chiave</span>
          <input type="password" value={value.key} onChange={(e) => set({ key: e.target.value })} autoComplete="off" />
          <span className="co-caption">Resta in questo browser, anche per la guida. Passa dal nostro server solo per raggiungere il fornitore e non la salviamo.</span>
        </label>
      </div>
      <div className="ai-key-foot">
        <p className="co-caption" role="status">{forgotten ? "Chiave cancellata da questo browser." : ""}</p>
        {value.key && <button type="button" className="co-btn co-btn-secondary" onClick={forget}>Cancella la chiave da questo browser</button>}
      </div>
    </>
  );
}
