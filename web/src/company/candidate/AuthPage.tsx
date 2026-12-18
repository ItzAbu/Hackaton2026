import { useEffect, useState, type FormEvent } from "react";
import { AuthBackdrop } from "../AuthBackdrop";
import { BrandLogo } from "../brand/Logo";
import { Icon } from "../icons";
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
  usePageTitle(mode === "login" ? "Accedi · Area utente" : "Crea account · Area utente");
  const toCompany = new URLSearchParams(location.search).get("next") === "company";
  const after = toCompany ? "/candidate/company" : "/candidate";
  const suffix = toCompany ? "?next=company" : "";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (getToken()) navigate(after, true);
  }, [after]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res =
        mode === "login"
          ? await candidateApi.login(email, password)
          : await candidateApi.register(name, email, password);
      setToken(res.token);
      navigate(after, true);
    } catch (err) {
      setError(errorText(err, mode));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="co-auth cp-auth">
      <AuthBackdrop />
      <main className="co-auth-wrap">
        <div className="co-auth-top">
          <Link to="/" className="co-brand">
            <BrandLogo height={64} />
          </Link>
          <Link to="/">
            <span aria-hidden="true" style={{ display: "inline-flex", transform: "scaleX(-1)" }}>
              <Icon name="arrow" size={16} />
            </span>
            <span>Torna al sito</span>
          </Link>
        </div>
        <h1 className="co-auth-h1">{mode === "login" ? "Area utente" : "Crea il tuo account"}</h1>
        <p className="co-auth-sub">
          Con un solo account ricevi gli inviti delle aziende come candidato e puoi chiedere l'accesso per la
          tua azienda. L'account resta facoltativo per giocare: il link ricevuto funziona sempre.
        </p>
        <div className="co-auth-box">
          <div className="co-tabs">
            <Link to={`/candidate/login${suffix}`} className="co-tab cp-tablink" aria-current={mode === "login" ? "page" : undefined}>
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
        </div>
      </main>
    </div>
  );
}
