import { useEffect, useState, type FormEvent } from "react";
import { AuthBackdrop } from "../AuthBackdrop";
import { BrandLogo } from "../brand/Logo";
import { PRODUCT_NAME } from "../brand";
import { Icon } from "../icons";
import { Link, navigate } from "../router";
import { AdminApiError, adminApi, setAdminToken } from "./api";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = `Accesso amministrazione · ${PRODUCT_NAME}`;
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await adminApi.login(email, password);
      setAdminToken(res.token);
      navigate("/admin", true);
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 429) setError("Troppi tentativi: riprova tra un minuto.");
      else setError(err instanceof Error ? err.message : "Errore imprevisto.");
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
            <span className="ad-badge">Amministrazione</span>
          </Link>
          <Link to="/">
            <span>Vai al sito</span>
          </Link>
        </div>
        <h1 className="co-auth-h1">Accesso amministrazione</h1>
        <p className="co-auth-sub">Area riservata al gestore del servizio.</p>
        <div className="co-auth-box">
          <form onSubmit={submit} className="co-form">
            <label className="co-field">
              <span>Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
            </label>
            <label className="co-field">
              <span>Password</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required maxLength={200} autoComplete="current-password" />
            </label>
            {error && <p className="co-alert co-alert-err" role="alert">{error}</p>}
            <button type="submit" className="co-btn co-btn-primary co-btn-block" disabled={busy}>
              {busy ? "Attendi..." : "Accedi"}
            </button>
          </form>
        </div>
        <ul className="co-auth-note">
          <li>
            <Icon name="key" size={16} />
            Non c'è registrazione: gli amministratori si creano dal server.
          </li>
        </ul>
      </main>
    </div>
  );
}
