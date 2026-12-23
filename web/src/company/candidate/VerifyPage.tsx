import { useEffect, useState } from "react";
import { usePageLang } from "../../lang";
import { PublicLayout } from "../landing/PublicPage";
import { TEXTS } from "../publicTexts";
import { Link } from "../router";
import { goLogin } from "../access";
import { clearToken, getToken } from "./api";
import { usePageTitle } from "./title";

// Chiavi dei testi, non frasi: cambiando lingua il messaggio si traduce
type State =
  | { kind: "loading" }
  | { kind: "ok"; message: "ok" | "already" }
  | { kind: "error"; message: "noCode" | "badCode" | "unreachable" }
  | { kind: "failed"; status: number; detail?: string };

const PENDING_CODE = "verifyCode";

// Il codice resta in questa scheda e fuori da ?next=, che finirebbe nei log del server a ogni ricarica.
function loginThenVerify(code: string) {
  sessionStorage.setItem(PENDING_CODE, code);
  history.replaceState(null, "", "/candidate/verify");
  goLogin();
}

async function verify(code: string): Promise<State | "login"> {
  const token = getToken();
  if (!token) return "login";
  let res: Response;
  try {
    res = await fetch("/api/candidate/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ code }),
    });
  } catch {
    return { kind: "error", message: "unreachable" };
  }
  if (res.ok) return { kind: "ok", message: "ok" };
  // Link aperto due volte, oppure link di un altro account
  if (res.status === 409) return { kind: "ok", message: "already" };
  if (res.status === 401) {
    clearToken();
    return "login";
  }
  if (res.status === 400) return { kind: "error", message: "badCode" };
  const data = (await res.json().catch(() => null)) as { message?: string } | null;
  return { kind: "failed", status: res.status, detail: data?.message };
}

export function VerifyPage() {
  const [lang] = usePageLang();
  const t = TEXTS[lang].verify;
  usePageTitle(t.doc);
  const [code] = useState(() => new URLSearchParams(location.search).get("code") ?? sessionStorage.getItem(PENDING_CODE));
  const [state, setState] = useState<State>(
    code ? { kind: "loading" } : { kind: "error", message: "noCode" },
  );

  useEffect(() => {
    if (!code) return;
    let alive = true;
    void verify(code).then((result) => {
      if (!alive) return;
      if (result === "login") loginThenVerify(code);
      else setState(result);
    });
    return () => {
      alive = false;
    };
  }, [code]);

  return (
    <PublicLayout title={t.title} auth>
        <div className="co-auth-box cp-stack" aria-live="polite">
          {state.kind === "loading" && <p role="status">{t.loading}</p>}
          {state.kind === "ok" && (
            <p className="co-alert co-alert-ok" role="status">
              {t[state.message]}
            </p>
          )}
          {state.kind === "error" && <p className="co-alert co-alert-err" role="alert">{t[state.message]}</p>}
          {state.kind === "failed" && (
            // Il messaggio del server è in italiano: in inglese resta quello generico
            <p className="co-alert co-alert-err" role="alert">{(lang === "it" && state.detail) || t.failed(state.status)}</p>
          )}
          {state.kind !== "loading" && (
            <Link to="/candidate" className="co-btn co-btn-primary co-btn-block">{t.invites}</Link>
          )}
        </div>
    </PublicLayout>
  );
}
