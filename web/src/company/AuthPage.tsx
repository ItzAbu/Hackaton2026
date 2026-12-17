import { useState, type FormEvent } from "react";
import { PRODUCT_NAME } from "./brand";
import { ApiError, api, setToken } from "./api";
import { Icon, Logo, type IconName } from "./icons";
import { navigate } from "./router";

const VALUES: { icon: IconName; title: string; text: string }[] = [
  { icon: "cube", title: "Escape room 3D per ruolo", text: "Ogni ruolo ha la sua stanza, con enigmi di difficoltà crescente." },
  { icon: "chart", title: "Punteggi per competenza", text: "Calcolati sul server: il candidato non può alterarli dal browser." },
  { icon: "shield", title: "Trasparenza e consenso", text: "Il candidato sa cosa viene misurato e dà il consenso prima di giocare." },
  { icon: "users", title: "Decide una persona", text: "Il punteggio è un supporto: non esclude nessuno in automatico." },
];

function errorText(err: unknown): string {
  if (err instanceof ApiError && err.status === 429) return "Troppi tentativi: riprova tra un minuto.";
  return err instanceof Error ? err.message : "Errore imprevisto.";
}

export function AuthPage() {
  const [tab, setTab] = useState<"login" | "register">("login");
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
      <section className="co-auth-intro" aria-label="Presentazione">
        <div className="co-brand co-brand-lg">
          <Logo size={36} />
          <span>{PRODUCT_NAME}</span>
        </div>
        <h1 className="co-auth-h1">Valuta i candidati giocando, non solo leggendo un CV.</h1>
        <p className="co-lead">
          {PRODUCT_NAME} permette alle aziende di valutare i candidati con un'escape room 3D pensata per il ruolo da assumere.
        </p>
        <ul className="co-values">
          {VALUES.map((v) => (
            <li key={v.title}>
              <span className="co-values-icon"><Icon name={v.icon} /></span>
              <div>
                <strong>{v.title}</strong>
                <p>{v.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <main className="co-auth-side">
        <div className="co-card co-auth-box">
          <h2 className="co-h2">Area aziende</h2>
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
      </main>
    </div>
  );
}
