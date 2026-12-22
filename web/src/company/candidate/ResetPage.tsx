import { useEffect, useState, type FormEvent } from "react";
import { clearAllTokens } from "../access";
import { PublicLayout } from "../landing/PublicPage";
import { Link } from "../router";
import { usePageTitle } from "./title";

async function send(path: string, body: unknown): Promise<{ status: number; mailAvailable?: boolean }> {
  try {
    const res = await fetch(`/api/password/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { ...((await res.json().catch(() => null)) as object | null), status: res.status };
  } catch {
    return { status: 0 };
  }
}

const failure = (status: number) =>
  status === 429 ? "Troppi tentativi: riprova tra un'ora."
  : status === 0 ? "Server non raggiungibile. Riprova tra poco."
  : "Operazione non riuscita. Controlla i dati e riprova.";

/** Recupero password: senza codice chiede l'email, col codice del link fa scegliere la nuova password. */
export function ResetPage() {
  usePageTitle("Recupera la password");
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get("code"));
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // Il codice non resta nella barra degli indirizzi né nella cronologia
  useEffect(() => {
    if (code) history.replaceState(null, "", "/reset");
  }, [code]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = code ? await send("reset", { code, newPassword: value }) : await send("forgot", { email: value });
    setBusy(false);
    if (code && r.status === 204) {
      clearAllTokens();
      setDone("Password cambiata. Ora puoi accedere con quella nuova.");
    } else if (code && r.status === 400) {
      setCode(null);
      setValue("");
      setError("Il link non è valido, è scaduto o è già stato usato. Scrivi la tua email per riceverne un altro.");
    } else if (!code && r.status === 200) {
      setDone(
        r.mailAvailable
          ? "Se l'indirizzo è registrato, tra poco ricevi un'email con il link. Vale un'ora: guarda anche nello spam."
          : "Su questo sito l'invio delle email non è ancora attivo: per cambiare password contatta chi lo gestisce.",
      );
    } else setError(failure(r.status));
  }

  return (
    <PublicLayout
      title={code ? "Scegli una nuova password" : "Password dimenticata"}
      sub={code ? undefined : "Scrivi l'email del tuo account: ti mandiamo un link per sceglierne una nuova."}
      auth
    >
      <div className="co-auth-box cp-stack">
        {done ? (
          <>
            <p className="co-alert co-alert-ok" role="status">{done}</p>
            <Link to="/login" className="co-btn co-btn-primary co-btn-block">Vai all'accesso</Link>
          </>
        ) : (
          <form onSubmit={submit} className="co-form">
            {code ? (
              <label className="co-field" key="password">
                <span>Nuova password (almeno 10 caratteri)</span>
                <input type="password" value={value} onChange={(e) => setValue(e.target.value)} required minLength={10} maxLength={200} autoComplete="new-password" />
              </label>
            ) : (
              <label className="co-field" key="email">
                <span>Email</span>
                <input type="email" value={value} onChange={(e) => setValue(e.target.value)} required autoComplete="email" />
              </label>
            )}
            {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
            <button type="submit" className="co-btn co-btn-primary co-btn-block" disabled={busy}>
              {busy ? "Attendi..." : code ? "Salva la password" : "Mandami il link"}
            </button>
            <p className="co-caption"><Link to="/login">Torna all'accesso</Link></p>
          </form>
        )}
      </div>
    </PublicLayout>
  );
}
