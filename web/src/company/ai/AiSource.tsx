// Con quale IA si scrive: la nostra, contata dal piano, o quella dell'azienda con la sua chiave.
import { useCallback, useEffect, useId, useState } from "react";
import { api } from "../api";
import { formatDay } from "../plans";
import { Link } from "../router";
import type { OurAi } from "../types";
import { Loader } from "../ui";
import { AiKey, useKey } from "./AiKey";
import type { Ai } from "./generate";

const UNKNOWN: OurAi = { problem: { error: "network", message: "Non riusciamo a sapere se la nostra IA è attiva. Puoi usare la tua chiave." }, left: 0, resetsOn: "" };

export const creations = (n: number): string => `${n} ${n === 1 ? "creazione" : "creazioni"}`;

export function useAi() {
  const key = useKey();
  const [ours, setOurs] = useState<OurAi | null>(null); // null: in caricamento
  const [mine, setMine] = useState(false);
  /** Da richiamare dopo ogni uso: il conto lo tiene il server */
  const refresh = useCallback(() => void api.ourAi().then(setOurs, () => setOurs(UNKNOWN)), []);
  useEffect(refresh, [refresh]);
  const usable = !!ours && !ours.problem && ours.left > 0;
  const source: "ours" | "mine" = usable && !mine ? "ours" : "mine";
  /** Pronta per una chiamata, o che cosa manca. */
  const take = (): Ai | string => (!ours ? "Un attimo: controlliamo se la nostra IA è attiva." : source === "ours" ? { ours: true } : key.take());
  return { ours, usable, source, setMine, key, take, refresh };
}
export type AiState = ReturnType<typeof useAi>;

export function AiSource({ ai: { ours, usable, source, setMine, key } }: { ai: AiState }) {
  const name = useId();
  if (!ours) return <Loader />;
  const why = ours.problem?.message ?? `Le creazioni con la nostra IA di questo mese sono finite: ripartono il ${formatDay(ours.resetsOn)}. Intanto puoi usare la tua chiave.`;
  return (
    <>
      {usable ? (
        <fieldset className="ai-set ai-source">
          <legend className="co-sr">Quale IA usare</legend>
          {([["ours", "La nostra IA", `Restano ${creations(ours.left)} questo mese.`], ["mine", "La mia chiave", "Senza limiti: i consumi li paghi tu al tuo fornitore."]] as const).map(([id, label, note]) => (
            <label key={id}>
              <input type="radio" className="co-check" name={name} checked={source === id} onChange={() => setMine(id === "mine")} />
              <span>{label}<span className="co-caption co-block">{note}</span></span>
            </label>
          ))}
        </fieldset>
      ) : (
        <p>{why} {ours.problem?.error === "ai_not_enabled" && <Link to="/company/settings">Vai alle Impostazioni</Link>}</p>
      )}
      {source === "mine" && <AiKey state={key} />}
    </>
  );
}
