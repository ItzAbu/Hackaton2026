import { useState, type FormEvent } from "react";
import { api, setToken } from "./api";
import { navigate } from "./router";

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
      setError(err instanceof Error ? err.message : "Errore imprevisto.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="co-auth">
      <section className="panel co-auth-box">
        <h1>Area aziende</h1>
        <div className="co-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "login"} className={tab === "login" ? "" : "secondary"} onClick={() => { setTab("login"); setError(null); }}>
            Accedi
          </button>
          <button type="button" role="tab" aria-selected={tab === "register"} className={tab === "register" ? "" : "secondary"} onClick={() => { setTab("register"); setError(null); }}>
            Registra azienda
          </button>
        </div>
        <form onSubmit={submit} className="co-form">
          {tab === "register" && (
            <label>
              Nome azienda
              <input value={company} onChange={(e) => setCompany(e.target.value)} required minLength={2} maxLength={80} autoComplete="organization" />
            </label>
          )}
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={tab === "register" ? 8 : 1} maxLength={128} autoComplete={tab === "login" ? "current-password" : "new-password"} />
          </label>
          {tab === "register" && <small className="co-muted">La password deve avere almeno 8 caratteri.</small>}
          {error && <p className="co-error" role="alert">{error}</p>}
          <button type="submit" disabled={busy}>
            {busy ? "Attendi..." : tab === "login" ? "Accedi" : "Crea account"}
          </button>
        </form>
      </section>
    </main>
  );
}
