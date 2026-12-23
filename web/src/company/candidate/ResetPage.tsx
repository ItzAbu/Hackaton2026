import { useEffect, useState, type FormEvent } from "react";
import { usePageLang } from "../../lang";
import { clearAllTokens } from "../access";
import { PublicLayout } from "../landing/PublicPage";
import { TEXTS } from "../publicTexts";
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

const failure = (status: number) => (status === 429 ? "tooMany" : status === 0 ? "unreachable" : "failed");

/** Recupero password: senza codice chiede l'email, col codice del link fa scegliere la nuova password. */
export function ResetPage() {
  const [lang] = usePageLang();
  const t = TEXTS[lang].reset;
  usePageTitle(t.doc);
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get("code"));
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  // Chiavi dei testi, non frasi: cambiando lingua il messaggio si traduce
  const [error, setError] = useState<"badLink" | ReturnType<typeof failure> | null>(null);
  const [done, setDone] = useState<"changed" | "sent" | "noMail" | null>(null);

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
      setDone("changed");
    } else if (code && r.status === 400) {
      setCode(null);
      setValue("");
      setError("badLink");
    } else if (!code && r.status === 200) {
      setDone(r.mailAvailable ? "sent" : "noMail");
    } else setError(failure(r.status));
  }

  return (
    <PublicLayout
      title={code ? t.newTitle : t.askTitle}
      sub={code ? undefined : t.askSub}
      auth
    >
      <div className="co-auth-box cp-stack">
        {done ? (
          <>
            <p className="co-alert co-alert-ok" role="status">{t[done]}</p>
            <Link to="/login" className="co-btn co-btn-primary co-btn-block">{t.goLogin}</Link>
          </>
        ) : (
          <form onSubmit={submit} className="co-form">
            {code ? (
              <label className="co-field" key="password">
                <span>{t.newPassword}</span>
                <input type="password" value={value} onChange={(e) => setValue(e.target.value)} required minLength={10} maxLength={200} autoComplete="new-password" />
              </label>
            ) : (
              <label className="co-field" key="email">
                <span>{t.email}</span>
                <input type="email" value={value} onChange={(e) => setValue(e.target.value)} required autoComplete="email" />
              </label>
            )}
            {error && <p className="co-alert co-alert-err" role="alert">{t[error]}</p>}
            <button type="submit" className="co-btn co-btn-primary co-btn-block" disabled={busy}>
              {busy ? t.wait : code ? t.save : t.send}
            </button>
            <p className="co-caption"><Link to="/login">{t.backLogin}</Link></p>
          </form>
        )}
      </div>
    </PublicLayout>
  );
}
