import { useState } from "react";
import type { NetworkConfig, NetworkData, NetworkLink } from "../../../types/api";
import { addressFields } from "./config";
import { ping, type PingReason, type PingResult } from "./lan";
import { nodeName } from "./links";

/** Il sintomo come lo vede un tecnico, mai che cosa correggere. sent: i pacchetti sono partiti. */
const SYMPTOM: Record<PingReason, { text: string; sent?: true }> = {
  cable: { text: "cavo di rete scollegato" },
  "port-down": { text: "la porta è spenta, nessun segnale sul cavo" },
  "no-address": { text: "nessun indirizzo IP" },
  duplicate: { text: "conflitto di indirizzi IP nella rete" },
  unreachable: { text: "host di destinazione non raggiungibile", sent: true },
  timeout: { text: "richiesta scaduta", sent: true },
};

const outcome = ({ reason }: PingResult) => (reason ? `non risponde, ${SYMPTOM[reason].text}` : "risponde");

/** Prove con il ping: quante se ne vogliono, sulla rete così com'è adesso. */
export function PingBench({ data, links, config }: { data: NetworkData; links: NetworkLink[]; config: NetworkConfig }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [last, setLast] = useState<{ links: NetworkLink[]; config: NetworkConfig; line?: { from: string; to: string; result: PingResult }; all?: PingResult[] } | null>(null);
  // cambiata la rete, gli esiti di prima non valgono più
  const now = last?.links === links && last.config === config ? last : null;
  const run = (a: string, b: string) => ping(data.nodes, links, config, a, b);
  const name = (id: string) => { const node = data.nodes.find((n) => n.id === id); return node ? nodeName(data, node) : id; };

  const hosts = data.nodes.filter((n) => addressFields(n).length);
  const targets = [...hosts, ...data.nodes.filter((n) => n.type === "internet")];
  const tests = data.tests ?? [], met = tests.filter((t, i) => now?.all?.[i].ok === t.ok).length;
  const options = (nodes: typeof hosts) => <><option value="">- scegli -</option>{nodes.map((n) => <option key={n.id} value={n.id}>{nodeName(data, n)}</option>)}</>;
  const line = now?.line, failed = line?.result.reason ? SYMPTOM[line.result.reason] : null;

  return (
    <section className="nb nb-bench" aria-label="Prova la rete">
      <h3>Prova la rete</h3>
      <p>Prova quante volte vuoi: queste prove non contano come tentativi. Conta solo la consegna.</p>
      <div className="nb-form nb-ping">
        <label>Ping da<select value={from} onChange={(e) => setFrom(e.target.value)}>{options(hosts)}</select></label>
        <label>a<select value={to} onChange={(e) => setTo(e.target.value)}>{options(targets)}</select></label>
        <button type="button" className="gm-btn" disabled={!from || !to || from === to}
          onClick={() => setLast({ ...now, links, config, line: { from, to, result: run(from, to) } })}>Ping</button>
      </div>
      <div className="nb-term" role="status">
        {line && (
          <>
            <p>{name(line.from)}&gt; ping {name(line.to)}</p>
            <p>{!failed ? `Risposta da ${name(line.to)}` : failed.sent ? `${failed.text[0].toUpperCase()}${failed.text.slice(1)}` : `Ping non partito: ${failed.text}`}</p>
            {(!failed || failed.sent) && <p>Pacchetti: 4 inviati, {failed ? 0 : 4} ricevuti</p>}
          </>
        )}
      </div>
      {tests.length > 0 && (
        <>
          <h4>Che cosa deve fare la rete</h4>
          <ul className="nb-tests">
            {tests.map((t, i) => {
              const result = now?.all?.[i], good = result?.ok === t.ok;
              return (
                <li key={t.id} className={!result ? "" : good ? "nb-good" : "nb-bad"}>
                  <span aria-hidden="true">{!result ? "" : good ? "✓" : "!"}</span>
                  <p>{t.label}{result && <small>{good ? "Come richiesto" : "Non come richiesto"}: {outcome(result)}</small>}</p>
                </li>
              );
            })}
          </ul>
          <button type="button" className="gm-btn" onClick={() => setLast({ ...now, links, config, all: tests.map((t) => run(t.from, t.to)) })}>Prova tutte le richieste</button>
          <p role="status">{now?.all && `Richieste rispettate: ${met} di ${tests.length}.`}</p>
        </>
      )}
    </section>
  );
}
