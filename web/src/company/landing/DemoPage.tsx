// Demo pubblica (/demo): si sceglie uno dei due giochi, il server crea una partita di prova (POST /api/demo)
// e si apre il gioco vero su /play/<token>. Le soluzioni restano sul server come per gli inviti normali.
import { useState } from "react";

const GAMES = [
  { role: "sviluppatore", title: "Sviluppatore", text: "Codice da correggere, log da leggere e scelte tecniche, in un ufficio in 3D." },
  { role: "elettricista", title: "Elettricista", text: "Cablaggi, misure col tester e sicurezza, in un cantiere a luci spente." },
] as const;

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
        Scegli un gioco e prova un'escape room come la vedrebbe un candidato. La partita di prova non conta
        per nessuna selezione.
      </p>
      <div className="lp-demo">
        {GAMES.map((g) => (
          <div key={g.role} className="lp-card lp-demo-card">
            <h2>{g.title}</h2>
            <p>{g.text}</p>
            <button type="button" className="co-btn co-btn-primary" disabled={busy !== null} onClick={() => start(g.role)}>
              {busy === g.role ? "Preparazione…" : <span>Gioca la demo<span className="lp-sr"> da {g.title.toLowerCase()}</span></span>}
            </button>
          </div>
        ))}
      </div>
      <p className="lp-sr" role="status">{busy ? "Preparazione della partita…" : ""}</p>
      {error && <p className="co-error" role="alert">{error}</p>}
    </>
  );
}
