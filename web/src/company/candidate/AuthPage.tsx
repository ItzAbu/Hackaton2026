import { useEffect, useState, type FormEvent } from "react";
import { usePageLang, type Lang } from "../../lang";
import { clearAllTokens, destination, login, requested, safeNext, saveTokens, storedTokens } from "../access";
import { PublicLayout } from "../landing/PublicPage";
import { TEXTS } from "../publicTexts";
import { Link, navigate } from "../router";
import { ApiError, candidateApi, getToken, setToken } from "./api";
import { usePageTitle } from "./title";

// Il messaggio del server è in italiano: in inglese si sceglie dallo stato.
function errorText(err: unknown, mode: "login" | "register", lang: Lang): string {
  const t = TEXTS[lang].auth;
  if (!(err instanceof ApiError)) return t.unexpected;
  if (err.status === 429) return mode === "login" ? t.tooManyLogin : t.tooManyRegister;
  if (err.status === 401) return t.wrong;
  if (err.status === 409) return t.taken;
  if (lang === "it") return err.message || t.check;
  if (err.status === 0) return t.unreachable;
  if (err.code === "company_closed") return t.companyClosed;
  return err.status === 400 ? t.check : t.unexpected;
}

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const [lang] = usePageLang();
  const t = TEXTS[lang].auth;
  usePageTitle(mode === "login" ? t.loginDoc : t.registerDoc);
  const params = new URLSearchParams(location.search);
  const next = params.get("next");
  const toCompany = next === "company";
  // "Ho un invito" nel menu porta a /login?invito=1
  const invited = mode === "login" && params.get("invito") === "1";
  // Chi si registra ha solo l'area utente: torna alla pagina chiesta se è lì o è pubblica
  const after = requested({ candidate: "nuovo" }, next) ?? "/candidate";
  const suffix = next && (toCompany || safeNext(next)) ? `?next=${encodeURIComponent(next)}` : "";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<unknown>(null);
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
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicLayout
      title={mode === "login" ? t.loginTitle : t.registerTitle}
      sub={toCompany ? t.companySub : invited ? t.inviteSub : mode === "login" ? t.loginSub : t.registerSub}
      auth
    >
        <div className="co-auth-box">
          {connected && (
            <div className="co-form">
              <p className="co-alert" role="status">
                {safeNext(next) || next === "company"
                  ? t.otherType
                  : t.connected}
              </p>
              <button
                type="button"
                className="co-btn co-btn-primary co-btn-block"
                onClick={() => navigate(destination(storedTokens(), null) ?? "/", true)}
              >
                {t.goArea}
              </button>
              <button
                type="button"
                className="co-btn co-btn-secondary co-btn-block"
                onClick={() => {
                  clearAllTokens();
                  setConnected(false);
                }}
              >
                {t.otherAccount}
              </button>
            </div>
          )}
          {!connected && <>
          <div className="co-tabs">
            <Link to={`/login${suffix}`} className="co-tab" aria-current={mode === "login" ? "page" : undefined}>
              {t.login}
            </Link>
            <Link to={`/candidate/register${suffix}`} className="co-tab" aria-current={mode === "register" ? "page" : undefined}>
              {t.register}
            </Link>
          </div>
          <form onSubmit={submit} className="co-form">
            {mode === "register" && (
              <label className="co-field">
                <span>{t.name}</span>
                <input value={name} onChange={(e) => setName(e.target.value)} required minLength={1} maxLength={100} autoComplete="name" />
              </label>
            )}
            <label className="co-field">
              <span>{t.email}</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            <label className="co-field">
              <span>{t.password}</span>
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
                {t.hint}
              </small>
            )}
            {error !== null && <p className="co-alert co-alert-err" role="alert">{errorText(error, mode, lang)}</p>}
            <button type="submit" className="co-btn co-btn-primary co-btn-block" disabled={busy}>
              {busy ? t.wait : mode === "login" ? t.login : t.register}
            </button>
          </form>
          {mode === "login" && <p className="co-caption co-top"><Link to="/reset">{t.forgot}</Link></p>}
          </>}
        </div>
    </PublicLayout>
  );
}
