import { useEffect, useState } from "react";
import { Logo } from "../icons";
import { PRODUCT_NAME } from "../brand";
import { Link } from "../router";
import { ApiError, candidateApi } from "./api";
import { usePageTitle } from "./title";

type State = { kind: "loading" } | { kind: "ok" } | { kind: "error"; message: string };

export function VerifyPage() {
  usePageTitle("Verifica email · Portale candidato");
  const [code] = useState(() => new URLSearchParams(location.search).get("code"));
  const [state, setState] = useState<State>(
    code ? { kind: "loading" } : { kind: "error", message: "Nel link manca il codice di verifica." },
  );

  useEffect(() => {
    if (!code) return;
    let alive = true;
    candidateApi
      .verify(code)
      .then(() => alive && setState({ kind: "ok" }))
      .catch((err: unknown) => {
        if (!alive) return;
        const message =
          err instanceof ApiError && err.status === 400
            ? "Il codice non è corretto o è scaduto (vale 48 ore). Dal portale puoi chiedere una nuova email."
            : err instanceof Error
              ? err.message
              : "Errore imprevisto.";
        setState({ kind: "error", message });
      });
    return () => {
      alive = false;
    };
  }, [code]);

  return (
    <div className="co-auth cp-auth">
      <main className="co-auth-wrap">
        <div className="co-auth-top">
          <Link to="/candidate" className="co-brand">
            <Logo size={30} />
            <span>{PRODUCT_NAME}</span>
          </Link>
        </div>
        <h1 className="co-auth-h1">Verifica email</h1>
        <div className="co-auth-box cp-stack" aria-live="polite">
          {state.kind === "loading" && <p role="status">Verifica in corso...</p>}
          {state.kind === "ok" && (
            <p className="co-alert co-alert-ok" role="status">
              Email verificata. Da ora vedi nel portale anche gli inviti mandati a questo indirizzo.
            </p>
          )}
          {state.kind === "error" && <p className="co-alert co-alert-err" role="alert">{state.message}</p>}
          {state.kind !== "loading" && (
            <Link to="/candidate" className="co-btn co-btn-primary co-btn-block">Vai ai tuoi inviti</Link>
          )}
        </div>
      </main>
    </div>
  );
}
