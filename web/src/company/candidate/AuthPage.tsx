import { useEffect, useState, type FormEvent } from "react";
import { clearAllTokens, destination, login, requested, safeNext, saveTokens, storedTokens } from "../access";
import { PublicLayout } from "../landing/PublicPage";
import { Link, navigate } from "../router";
import { ApiError, candidateApi, getToken, setToken } from "./api";
import { usePageTitle } from "./title";

function errorText(err: unknown, mode: "login" | "register"): string {
  if (err instanceof ApiError) {
    if (err.status === 429) return mode === "login" ? "Troppi tentativi: riprova tra un minuto." : "Troppi tentativi: riprova più tardi.";
    if (err.status === 401) return "Email o password non corretti.";
    if (err.status === 409) return "Questa email è già registrata: prova ad accedere.";
    if (err.status === 400 && mode === "register") return err.message || "Controlla i dati inseriti.";
    return err.message;
  }
  return "Errore imprevisto.";
}

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  usePageTitle(mode === "login" ? "Accedi" : "Crea account · Area utente");
  const next = new URLSearchParams(location.search).get("next");
  const toCompany = next === "company";
  const after = toCompany ? "/candidate/company" : "/candidate";
  const suffix = toCompany ? "?next=company" : "";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Già collegato a /login: se la pagina chiesta è permessa ci va, altrimenti sceglie l'utente.
  const [connected, setConnected] = useState(() => mode === "login" && !!destination(storedTokens(), null));
  useEffect(() => {
    const to = mode === "login" ? requested(storedTokens(), next) : getToken() ? after : null;
    if (to) navigate(to, true);
  }, [mode, next, after]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "login") {
        const tokens = await login(email, password);
        saveTokens(tokens);
        // replace: Indietro non torna al modulo di accesso già usato.
        location.replace(destination(tokens, next) ?? "/");
      } else {
        const res = await candidateApi.register(name, email, password);
        clearAllTokens();
        setToken(res.token);
        navigate(after, true);
      }
    } catch (err) {
      setError(errorText(err, mode));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicLayout
      title={mode === "login" ? "Accedi" : "Crea il tuo account"}
      sub={
        mode === "login"
          ? "Un solo accesso per candidati e aziende: ti portiamo nella tua area."
          : "Con un solo account ricevi gli inviti delle aziende come candidato e puoi chiedere l'accesso per la " +
            "tua azienda. L'account resta facoltativo per giocare: il link ricevuto funziona sempre."
      }
      auth
    >
        <div className="co-auth-box">
          {connected && (
            <div className="co-form">
              <p className="co-alert" role="status">
                {safeNext(next) || next === "company"
                  ? "Questa pagina richiede un altro tipo di account: con quello attuale non puoi aprirla."
                  : "Sei già collegato."}
              </p>
              <button
                type="button"
                className="co-btn co-btn-primary co-btn-block"
                onClick={() => navigate(destination(storedTokens(), null) ?? "/", true)}
              >
                Vai alla tua area
              </button>
              <button
                type="button"
                className="co-btn co-btn-secondary co-btn-block"
                onClick={() => {
                  clearAllTokens();
                  setConnected(false);
                }}
              >
                Accedi con un altro account
              </button>
            </div>
          )}
          {!connected && <>
          <div className="co-tabs">
            <Link to={`/login${suffix}`} className="co-tab cp-tablink" aria-current={mode === "login" ? "page" : undefined}>
              Accedi
            </Link>
            <Link to={`/candidate/register${suffix}`} className="co-tab cp-tablink" aria-current={mode === "register" ? "page" : undefined}>
              Crea account
            </Link>
          </div>
          <form onSubmit={submit} className="co-form">
            {mode === "register" && (
              <label className="co-field">
                <span>Nome e cognome</span>
                <input value={name} onChange={(e) => setName(e.target.value)} required minLength={1} maxLength={100} autoComplete="name" />
              </label>
            )}
            <label className="co-field">
              <span>Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            <label className="co-field">
              <span>Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === "register" ? 10 : 1}
                maxLength={200}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                aria-describedby={mode === "register" ? "cp-pw-hint" : undefined}
              />
            </label>
            {mode === "register" && (
              <small id="cp-pw-hint" className="co-caption">
                Almeno 10 caratteri. Ti mandiamo un'email per verificare l'indirizzo.
              </small>
            )}
            {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
            <button type="submit" className="co-btn co-btn-primary co-btn-block" disabled={busy}>
              {busy ? "Attendi..." : mode === "login" ? "Accedi" : "Crea account"}
            </button>
          </form>
          {mode === "login" && <p className="co-caption co-top"><Link to="/reset">Password dimenticata?</Link></p>}
          </>}
        </div>
    </PublicLayout>
  );
}
