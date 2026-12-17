import { MessagePage } from "./MessagePage";

export function HomePage() {
  return (
    <MessagePage title="Link d'invito mancante">
      <p>Per giocare serve il link d'invito ricevuto dall'azienda.</p>
      {import.meta.env.DEV && (
        <p>
          Sviluppo: <a href="/play/demo?mock" style={{ color: "var(--accent-2)" }}>prova con il server finto</a>
        </p>
      )}
    </MessagePage>
  );
}
