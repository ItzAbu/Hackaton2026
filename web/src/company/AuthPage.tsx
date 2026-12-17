import { useState, type FormEvent } from "react";
import { PRODUCT_NAME } from "./brand";
import { ApiError, api, setToken } from "./api";
import { Icon, Logo, type IconName } from "./icons";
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
  // ?tab=register apre direttamente la scheda "Crea account".
  const [tab, setTab] = useState<"login" | "register">(() =>
    new URLSearchParams(location.search).get("tab") === "register" ? "register" : "login",
  );
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res =
        tab === "login" ? await api.login(email, password) : await api.register(company, email, password);
      setToken(res.token);
      navigate("/company", true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function pick(t: "login" | "register") {
    setTab(t);
    setError(null);
  }

  return (
    <div className="co-auth">
      <main className="co-auth-wrap">
        <div className="co-auth-top">
          <Link to="/" className="co-brand">
            <Logo size={30} />
            <span>{PRODUCT_NAME}</span>
          </Link>
          <Link to="/">
            <span aria-hidden="true" style={{ display: "inline-flex", transform: "scaleX(-1)" }}>
              <Icon name="arrow" size={16} />
            </span>
            <span>Torna al sito</span>
          </Link>
        </div>
        <h1 className="co-auth-h1">{tab === "login" ? "Bentornato" : "Crea il tuo account"}</h1>
        <p className="co-auth-sub">
          {tab === "login"
            ? "Accedi all'area aziende per leggere i report dei candidati."
            : "Crea l'account della tua azienda e invia il primo invito."}
        </p>
        <div className="co-auth-box">
          <div className="co-tabs" role="tablist" aria-label="Accesso">
            <button type="button" role="tab" id="co-tab-login" aria-selected={tab === "login"} className="co-tab" onClick={() => pick("login")}>
              Accedi
            </button>
            <button type="button" role="tab" id="co-tab-register" aria-selected={tab === "register"} className="co-tab" onClick={() => pick("register")}>
              Crea account
            </button>
          </div>
          <form onSubmit={submit} className="co-form" role="tabpanel" aria-labelledby={`co-tab-${tab}`}>
            {tab === "register" && (
              <label className="co-field">
                <span>Nome azienda</span>
                <input value={company} onChange={(e) => setCompany(e.target.value)} required minLength={2} maxLength={80} autoComplete="organization" />
              </label>
            )}
            <label className="co-field">
              <span>Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            <label className="co-field">
              <span>Password</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={tab === "register" ? 8 : 1} maxLength={128} autoComplete={tab === "login" ? "current-password" : "new-password"} />
            </label>
            {tab === "register" && <small className="co-caption">La password deve avere almeno 8 caratteri.</small>}
            {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
            <button type="submit" className="co-btn co-btn-primary co-btn-block" disabled={busy}>
              {busy ? "Attendi..." : tab === "login" ? "Accedi" : "Crea account"}
            </button>
          </form>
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
