import { Centered } from "./Centered";

const btn = {
  display: "inline-block", padding: "8px 14px", fontWeight: 700, textTransform: "uppercase" as const,
  border: "3px solid #f6f1e4", textDecoration: "none", color: "#f6f1e4", background: "#1d1a14", boxShadow: "3px 3px 0 #000",
};

export function HomePage() {
  return (
    <Centered wide>
      <h1 style={{ marginTop: 0, fontSize: 24, textTransform: "uppercase", letterSpacing: 1 }}>Escape room per selezionare talenti</h1>
      <p>
        Le aziende valutano i candidati con un gioco: per ogni ruolo c'è un'escape room in 3D, con cinque stanze di
        difficoltà crescente, dallo Stagista al Tech Lead. Si misurano competenze e modo di ragionare, e decide sempre una persona.
      </p>
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", marginTop: 20 }}>
        <section style={{ border: "3px solid #4a5876", padding: 14 }}>
          <h2 style={{ margin: "0 0 6px", fontSize: 16 }}>Sei un candidato?</h2>
          <p style={{ margin: 0, color: "var(--muted)" }}>Usa il link ricevuto dall'azienda che ti ha invitato.</p>
        </section>
        <section style={{ border: "3px solid #4a5876", padding: 14 }}>
          <h2 style={{ margin: "0 0 6px", fontSize: 16 }}>Sei un'azienda?</h2>
          <p style={{ margin: "0 0 10px", color: "var(--muted)" }}>Invita i candidati e consulta i risultati.</p>
          <a href="/company/login" style={btn}>Accedi</a>
        </section>
      </div>
      {import.meta.env.DEV && (
        <p style={{ marginBottom: 0 }}>
          Sviluppo: <a href="/play/demo?mock" style={{ color: "var(--accent-2)" }}>prova con il server finto</a>
        </p>
      )}
    </Centered>
  );
}
