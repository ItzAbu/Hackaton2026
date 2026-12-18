import { useEffect, useState, type FormEvent } from "react";
import { AuthBackdrop } from "./AuthBackdrop";
import { BrandLogo } from "./brand/Logo";
import { ApiError, api, setToken } from "./api";
import { Icon, type IconName } from "./icons";
import { Link, navigate } from "./router";

const NOTES: { icon: IconName; text: string }[] = [
  { icon: "shield", text: "Consenso del candidato" },
  { icon: "users", text: "Decide sempre una persona" },
  { icon: "clock", text: "Dati conservati 180 giorni" },
];

function errorText(err: unknown): string {
  if (err instanceof ApiError && err.status === 429) return "Troppi tentativi: riprova tra un minuto.";
  return err instanceof Error ? err.message : "Errore imprevisto.";
}

export function AuthPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Le aziende non si registrano più qui: ?tab=register porta alla registrazione utente.
  useEffect(() => {
    if (new URLSearchParams(location.search).get("tab") === "register") navigate("/candidate/register?next=company", true);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.login(email, password);
      setToken(res.token);
      navigate("/company", true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="co-auth">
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
        <h1 className="co-auth-h1">Area aziende</h1>
        <p className="co-auth-sub">Accedi per leggere i report dei candidati.</p>
        <div className="co-auth-box">
          <form onSubmit={submit} className="co-form">
            <label className="co-field">
              <span>Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            <label className="co-field">
              <span>Password</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required maxLength={128} autoComplete="current-password" />
            </label>
            {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
            <button type="submit" className="co-btn co-btn-primary co-btn-block" disabled={busy}>
              {busy ? "Attendi..." : "Accedi"}
            </button>
          </form>
          <p className="co-caption" style={{ marginTop: 16 }}>
            <strong>Nuova azienda?</strong> <Link to="/candidate/register?next=company">Crea un account utente e chiedi l&apos;accesso per la tua azienda</Link>.
          </p>
          <p className="co-caption">
            Hai già un account utente? <Link to="/candidate/login?next=company">Accedi</Link>
          </p>
        </div>
        <ul className="co-auth-note">
          {NOTES.map((n) => (
            <li key={n.text}>
              <Icon name={n.icon} size={16} />
              {n.text}
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
