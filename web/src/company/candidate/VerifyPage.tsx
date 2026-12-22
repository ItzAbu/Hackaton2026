import { useEffect, useState } from "react";
import { PublicLayout } from "../landing/PublicPage";
import { Link } from "../router";
import { goLogin } from "../access";
import { clearToken, getToken } from "./api";
import { usePageTitle } from "./title";

type State = { kind: "loading" } | { kind: "ok"; message: string } | { kind: "error"; message: string };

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
    return { kind: "error", message: "Server non raggiungibile. Riprova tra poco." };
  }
  if (res.ok) {
    return { kind: "ok", message: "Email verificata. Da ora vedi nel portale anche gli inviti mandati a questo indirizzo." };
  }
  // Link aperto due volte, oppure link di un altro account
  if (res.status === 409) {
    return {
      kind: "ok",
      message:
        "L'email dell'account con cui sei collegato è già verificata. " +
        "Se il link è arrivato a un altro indirizzo, esci e accedi con quell'account.",
    };
  }
  if (res.status === 401) {
    clearToken();
    return "login";
  }
  if (res.status === 400) {
    return {
      kind: "error",
      message:
        "Il codice non è corretto, è scaduto (vale 48 ore) o è di un altro account. " +
        "Accedi con l'account che ha ricevuto l'email, oppure chiedi una nuova email dal portale.",
    };
  }
  const data = (await res.json().catch(() => null)) as { message?: string } | null;
  return { kind: "error", message: data?.message ?? `Errore ${res.status}` };
}

export function VerifyPage() {
  usePageTitle("Verifica email · Area utente");
  const [code] = useState(() => new URLSearchParams(location.search).get("code") ?? sessionStorage.getItem(PENDING_CODE));
  const [state, setState] = useState<State>(
    code ? { kind: "loading" } : { kind: "error", message: "Nel link manca il codice di verifica." },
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
    <PublicLayout title="Verifica email" auth>
        <div className="co-auth-box cp-stack" aria-live="polite">
          {state.kind === "loading" && <p role="status">Verifica in corso...</p>}
          {state.kind === "ok" && (
            <p className="co-alert co-alert-ok" role="status">
              {state.message}
            </p>
          )}
          {state.kind === "error" && <p className="co-alert co-alert-err" role="alert">{state.message}</p>}
          {state.kind !== "loading" && (
            <Link to="/candidate" className="co-btn co-btn-primary co-btn-block">Vai ai tuoi inviti</Link>
          )}
        </div>
    </PublicLayout>
  );
}
