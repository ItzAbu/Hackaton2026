// Demo pubblica (/demo): si sceglie uno dei due giochi, il server crea una partita di prova (POST /api/demo)
// e si apre il gioco vero su /play/<token>. Le soluzioni restano sul server come per gli inviti normali.
import { useState } from "react";
import { GAMES } from "./games";

export function DemoPage() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function start(role: string) {
    setBusy(role);
    setError("");
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = (await res.json().catch(() => ({}))) as { token?: string; message?: string };
      if (!res.ok || !data.token) throw new Error(data.message ?? `Errore ${res.status}`);
      location.assign(`/play/${encodeURIComponent(data.token)}`);
    } catch (e) {
      setError(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Server non raggiungibile. Riprova tra poco.");
      setBusy(null);
    }
  }

  return (
    <>
      <p className="lp-road-intro">
        Scegli un gioco e provalo come lo vedrebbe un candidato: due stanze di prova, con enigmi diversi da
        quelli delle selezioni. La partita di prova non conta per nessuna selezione.
      </p>
      <div className="lp-demo">
        {GAMES.map((g) => (
          <section key={g.role} className="lp-door" aria-labelledby={`lp-demo-${g.role}`}>
            <img src={g.rooms[1].image} width={960} height={540} alt={`Schermata del gioco ${g.title}`} />
            <div className="lp-door-in">
              <h2 id={`lp-demo-${g.role}`}>{g.title}</h2>
              <p className="lp-door-place">{g.place}</p>
              <p>{g.text}</p>
              <p>Due stanze di prova, {g.rooms[0].title} e {g.rooms[1].title}: 14 minuti al massimo.</p>
              <button type="button" className="co-btn co-btn-primary lp-btn-lg" disabled={busy !== null} onClick={() => start(g.role)}>
                {busy === g.role ? "Preparazione…" : <span>Gioca la demo<span className="co-sr"> da {g.title.toLowerCase()}</span></span>}
              </button>
            </div>
          </section>
        ))}
      </div>
      <p className="co-sr" role="status">{busy ? "Preparazione della partita…" : ""}</p>
      {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
    </>
  );
}
