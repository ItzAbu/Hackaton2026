import { useState } from "react";
import { Loader, ErrorBox } from "../ui";
import { Link } from "../router";
import { adminApi, type Overview, type PuzzleStat, type RoomStat } from "./api";
import { HBars, SeriesChart } from "./AdminCharts";
import { fDuration, fInt, fPct, fRating } from "./fmt";
import { useFetch } from "./useFetch";

const PERIODS = [7, 30, 90];

const DEVICE_LABEL: Record<string, string> = {
  desktop: "Computer",
  mobile: "Telefono",
  tablet: "Tablet",
  unknown: "Non rilevato",
};

export function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="co-kpi">
      <div className="co-kpi-value">{value}</div>
      <div className="co-kpi-label">{label}</div>
      {hint && <div className="co-caption">{hint}</div>}
    </div>
  );
}

export function RoomsTable({ rooms }: { rooms: RoomStat[] }) {
  if (rooms.length === 0) return <p className="co-caption">Nessuna stanza usata finora.</p>;
  return (
    <div className="co-scroll">
      <table className="co-table">
        <caption className="co-sr">Utilizzo delle stanze</caption>
        <thead>
          <tr>
            <th scope="col">Stanza</th>
            <th scope="col">Iniziate</th>
            <th scope="col">Completate</th>
            <th scope="col">Punteggio medio</th>
          </tr>
        </thead>
        <tbody>
          {rooms.map((r) => (
            <tr key={r.roomId}>
              <td>{r.title}</td>
              <td>{fInt(r.started)}</td>
              <td>{fInt(r.completed)}</td>
              <td>{fPct(r.avgScorePct)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const fAvg = (v: number) => v.toLocaleString("it-IT", { maximumFractionDigits: 1 });

function PuzzlesTable({ puzzles }: { puzzles: PuzzleStat[] }) {
  if (puzzles.length === 0) return <p className="co-caption">Nessun enigma è stato ancora visto in almeno 5 partite.</p>;
  return (
    <div className="co-scroll" tabIndex={0} role="region" aria-label="Tabella degli enigmi da rivedere">
      <table className="co-table ad-puzzles">
        <caption className="co-sr">Enigmi da rivedere, dal meno risolto</caption>
        <thead>
          <tr>
            <th scope="col">Enigma e stanza</th>
            <th scope="col">Visto</th>
            <th scope="col">Risolto</th>
            <th scope="col">Errori medi</th>
            <th scope="col">Aiuti medi</th>
          </tr>
        </thead>
        <tbody>
          {puzzles.map((p) => (
            <tr key={p.puzzleId}>
              <th scope="row">
                {p.title}
                <div className="co-caption">{p.room}</div>
              </th>
              <td>{fInt(p.seen)}</td>
              <td>{fPct(p.solvedRate)}</td>
              <td>{fAvg(p.avgWrong)}</td>
              <td>{fAvg(p.avgHints)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Content({ o, days, onDays }: { o: Overview; days: number; onDays: (d: number) => void }) {
  const deviceRows = Object.entries(o.devices).map(([k, v]) => ({ label: DEVICE_LABEL[k] ?? k, value: v }));
  const deviceTotal = deviceRows.reduce((a, r) => a + r.value, 0);
  return (
    <div className="co-stack">
      <section className="co-stack" aria-labelledby="ad-h-totals">
        <h2 className="co-h2" id="ad-h-totals">Numeri in tutto</h2>
        <p className="co-caption">Demo pubblica: {fInt(o.demo.started24h)} partite nelle ultime 24 ore. Non conta negli altri numeri.</p>
        <div className="co-kpis">
          <Link to="/admin/requests" className="ad-kpi-link" aria-label="Richieste in attesa: vai all'elenco">
            <Kpi label="Richieste in attesa" value={fInt(o.totals.pendingCompanyRequests ?? 0)} hint="Apri l'elenco" />
          </Link>
          <Kpi label="Aziende registrate" value={fInt(o.totals.companies)} />
          <Kpi label="Account candidati" value={fInt(o.totals.candidateAccounts)} />
          <Kpi label="Inviti" value={fInt(o.totals.invites)} />
          <Kpi label="Partite iniziate" value={fInt(o.totals.started)} hint={`tasso di avvio ${fPct(o.rates.startRate)}`} />
          <Kpi label="Partite completate" value={fInt(o.totals.completed)} hint={`tasso di completamento ${fPct(o.rates.completionRate)}`} />
          <Kpi label="Prove interrotte" value={fInt(o.totals.interrupted)} hint="chiuse prima della fine" />
          <Kpi label="Durata media" value={fDuration(o.avgDurationSec)} />
          <Kpi label="Punteggio medio" value={fPct(o.avgScorePct)} />
          <Kpi label="Recensioni" value={fInt(o.totals.reviews)} />
          <Kpi label="Voto medio delle aziende" value={fRating(o.ratings.company.avg)} hint={`${fInt(o.ratings.company.count)} recensioni`} />
          <Kpi label="Voto medio dei candidati" value={fRating(o.ratings.candidate.avg)} hint={`${fInt(o.ratings.candidate.count)} recensioni`} />
        </div>
      </section>

      <div className="ad-period" role="group" aria-label="Periodo di andamento e dispositivi">
        {PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            className={`co-btn ${days === p ? "co-btn-primary" : "co-btn-secondary"}`}
            aria-pressed={days === p}
            onClick={() => onDays(p)}
          >
            {p} giorni
          </button>
        ))}
      </div>

      <section className="co-card" aria-labelledby="ad-h-series">
        <h2 className="co-h2" id="ad-h-series">Andamento giornaliero</h2>
        <SeriesChart series={o.series} title={`Inviti, partite iniziate e concluse, ultimi ${days} giorni`} />
      </section>

      <section className="co-card" aria-labelledby="ad-h-dev">
        <h2 className="co-h2" id="ad-h-dev">Dispositivi</h2>
        {deviceTotal === 0 ? (
          <p className="co-caption">Nessuna partita nel periodo.</p>
        ) : (
          <HBars label="Partite per dispositivo" rows={deviceRows.map((r) => ({ ...r, hint: `(${fPct(r.value / deviceTotal)})` }))} />
        )}
      </section>
      <section className="co-card" aria-labelledby="ad-h-rooms">
        <h2 className="co-h2" id="ad-h-rooms">Stanze, in tutto</h2>
        <RoomsTable rooms={o.rooms} />
      </section>

      <section className="co-card" aria-labelledby="ad-h-puzzles">
        <h2 className="co-h2" id="ad-h-puzzles">Enigmi da rivedere</h2>
        <p className="co-caption">I 15 meno risolti, in tutto. Solo quelli visti in almeno 5 partite chiuse.</p>
        <PuzzlesTable puzzles={o.puzzlesToReview} />
      </section>

      <section className="co-card" aria-labelledby="ad-h-feedback">
        <h2 className="co-h2" id="ad-h-feedback">Questionario dei candidati</h2>
        {o.feedback ? (
          <dl className="co-dl">
            <dt>Istruzioni chiare</dt><dd>{fRating(o.feedback.clarity)}</dd>
            <dt>Difficoltà percepita</dt><dd>{fRating(o.feedback.difficulty)}</dd>
            <dt>Comandi comodi</dt><dd>{fRating(o.feedback.controls)}</dd>
            <dt>Risposte</dt><dd>{fInt(o.feedback.count)}, da sempre</dd>
          </dl>
        ) : (
          <p className="co-caption">Le medie compaiono da 5 risposte in su, per non far riconoscere chi ha risposto.</p>
        )}
      </section>
    </div>
  );
}

export function OverviewPage() {
  const [days, setDays] = useState(30);
  const { data, error, loading, reload } = useFetch(`overview-${days}`, () => adminApi.overview(days));

  return (
    <div className="co-stack" aria-busy={loading}>
      {loading && !data ? <Loader /> : error || !data ? <ErrorBox message={error ?? "Dati non disponibili."} onRetry={reload} /> : <Content o={data} days={days} onDays={setDays} />}
    </div>
  );
}
