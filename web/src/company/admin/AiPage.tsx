import { useState } from "react";
import { Link } from "../router";
import { ErrorBox, Loader, Progress } from "../ui";
import { adminApi, type AdminAi, type AiTarget } from "./api";
import { fDateTime, fInt } from "./fmt";
import { useFetch } from "./useFetch";

const TARGET: Record<AiTarget, string> = { companies: "Stanze delle aziende", guide: "Guida del sito" };
const NOTE: Record<AiTarget, string> = {
  companies: "Quando è spenta, le aziende possono usare solo la loro chiave.",
  guide: "Quando è spenta, la guida risponde solo a chi usa una sua chiave.",
};

/** Stato, prova, interruttori e consumo della nostra IA. */
export function AiPage() {
  const { data, error, loading, reload } = useFetch("ai", adminApi.ai);
  if (loading && !data) return <Loader />;
  if (error || !data) return <ErrorBox message={error ?? "Dati non disponibili."} onRetry={reload} />;
  return (
    <div className="co-stack" aria-busy={loading}>
      <Connection ai={data} onTested={reload} />
      <Switches ai={data} onChanged={reload} />
      <Today today={data.today} />
      <Companies rows={data.companies} />
    </div>
  );
}

function Connection({ ai, onTested }: { ai: AdminAi; onTested: () => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function test() {
    setBusy(true);
    setResult(null);
    try {
      setResult(await adminApi.testAi());
      onTested();
    } catch (e) {
      setResult({ ok: false, message: e instanceof Error ? e.message : "Prova non riuscita." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="co-card co-stack" aria-labelledby="ad-h-ai">
      <h2 className="co-h2" id="ad-h-ai">{ai.configured ? "La nostra IA è configurata" : "La nostra IA non è configurata"}</h2>
      <dl className="ad-dl">
        <div><dt>Host del fornitore</dt><dd>{ai.host ?? "nessuno"}</dd></div>
        <div><dt>Nome del deployment</dt><dd>{ai.model ?? "nessuno"}</dd></div>
        <div><dt>Ragionamento</dt><dd>{ai.reasoning ? `${ai.reasoning.guide} per la guida, ${ai.reasoning.rooms} per le stanze` : "non impostato"}</dd></div>
      </dl>
      {ai.configured && (
        <div>
          <button type="button" className="co-btn co-btn-primary" disabled={busy} onClick={() => void test()}>{busy ? "Provo..." : "Prova la connessione"}</button>
          <p className="co-caption co-top">Manda una richiesta piccola al modello. Costa pochi token; una prova ogni 10 secondi.</p>
        </div>
      )}
      {result && <p className={`co-alert ${result.ok ? "co-alert-ok" : "co-alert-err"}`} role={result.ok ? "status" : "alert"}>{result.message}</p>}
      <details open={!ai.configured}>
        <summary>Come cambiare la chiave</summary>
        <p>La chiave sta solo nel file <code>server/.env</code>, sul computer del server. Da questa pagina non si vede e non si cambia.</p>
        <ol>
          <li>Nella risorsa Azure OpenAI apri "Chiavi ed endpoint" e copia una chiave.</li>
          <li>In <code>server/.env</code> scrivi <code>AGENTIC_LLM_API_KEY</code>, <code>AGENTIC_LLM_BASE_URL</code> (finisce con <code>/openai/v1</code>), <code>AGENTIC_LLM_MODEL</code> (il nome del deployment) e <code>AGENTIC_LLM_REASONING=minimal</code>.</li>
          <li>Riavvia il server, poi torna qui e prova la connessione.</li>
        </ol>
      </details>
    </section>
  );
}

function Switches({ ai, onChanged }: { ai: AdminAi; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function flip(target: AiTarget, on: boolean) {
    setBusy(true);
    setError(null);
    try {
      await adminApi.setAiSwitch(target, on);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Modifica non riuscita.");
    } finally {
      setBusy(false);
      onChanged();
    }
  }

  return (
    <section className="co-card co-stack" aria-labelledby="ad-h-switch">
      <h2 className="co-h2" id="ad-h-switch">Accendi e spegni</h2>
      <p>Vale subito, senza riavviare il server.</p>
      <ul className="co-list">
        {(Object.keys(TARGET) as AiTarget[]).map((target) => {
          const on = ai.switches[target];
          return (
            <li key={target} className="co-list-row">
              <span><strong>{TARGET[target]}: {on ? "accesa" : "spenta"}</strong><span className="co-caption co-block">{NOTE[target]}</span></span>
              <button type="button" className="co-btn co-btn-secondary" disabled={busy} onClick={() => void flip(target, !on)}>{on ? "Spegni" : "Accendi"}<span className="co-sr"> {TARGET[target]}</span></button>
            </li>
          );
        })}
      </ul>
      {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
      <h3 className="co-h2">Storico</h3>
      {ai.history.length === 0 ? <p className="co-muted">Nessuna modifica.</p> : (
        <ul className="co-list">
          {ai.history.map((h) => (
            <li key={h.id}>
              {TARGET[h.target]}: {h.on ? "accesa" : "spenta"}
              <span className="co-caption co-block ad-wrap">{fDateTime(h.createdAt)}, {h.changedBy}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Today({ today: t }: { today: AdminAi["today"] }) {
  const rows = [["Richieste", t.requests, t.maxRequests], ["Token", t.tokens, t.maxTokens]] as const;
  return (
    <section className="co-card" aria-labelledby="ad-h-today">
      <h2 className="co-h2" id="ad-h-today">Usati oggi</h2>
      <ul className="co-list co-plan-usage">
        {rows.map(([label, used, max]) => (
          <li key={label}>
            <span className="co-row-between"><span>{label}</span><strong>{fInt(used)} su {fInt(max)}</strong></span>
            <Progress value={Math.min(used, max)} max={max} label={label} />
          </li>
        ))}
      </ul>
      <p className="co-caption">Guida e stanze insieme. Il conto riparte a mezzanotte UTC e anche quando si riavvia il server. I limiti si cambiano in <code>server/.env</code>.</p>
    </section>
  );
}

function Companies({ rows }: { rows: AdminAi["companies"] }) {
  const asking = rows.filter((c) => c.requested && !c.enabled);
  const active = rows.filter((c) => c.enabled);
  return (
    <section className="co-card co-stack" aria-labelledby="ad-h-aico">
      <h2 className="co-h2" id="ad-h-aico">Aziende</h2>
      {asking.length > 0 && (
        <div className="co-alert">
          <p><strong>Hanno chiesto la nostra IA.</strong> Si accende nella scheda dell'azienda.</p>
          <ul className="co-bullets">{asking.map((c) => <li key={c.id}><Link to={`/admin/companies/${c.id}`}>{c.name}</Link></li>)}</ul>
        </div>
      )}
      {active.length === 0 ? <p className="co-muted">Nessuna azienda ha la nostra IA attiva.</p> : (
        <ul className="co-list">
          {active.map((c) => (
            <li key={c.id} className="co-list-row">
              <Link to={`/admin/companies/${c.id}`}>{c.name}</Link>
              <span>{c.used} creazioni su {c.max} questo mese</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
