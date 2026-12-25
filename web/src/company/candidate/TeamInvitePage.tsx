// /candidate/team?token=...: chi riceve l'invito accede (e torna qui), legge da chi arriva ed entra nel team.
import { useCallback, useEffect, useState } from "react";
import { usePageLang } from "../../lang";
import { clearAllTokens, saveTokens, storedTokens } from "../access";
import { PublicLayout } from "../landing/PublicPage";
import { Link, navigate } from "../router";
import { focusOnMount } from "../ui";
import { ApiError, candidateApi, getToken, type TeamPreview } from "./api";
import { OpenCompanyButton } from "./OpenCompanyButton";
import { TEAM_INVITE_TEXTS } from "./teamInviteTexts";
import { usePageTitle } from "./title";

const HERE = "/candidate/team";
const PENDING = "teamInvite";

type Problem = "noToken" | "missing" | "expired" | "wrongAccount" | "closed" | "busy" | "limit" | "failed";
type State = { kind: "signedOut" | "loading" } | { kind: "ready"; preview: TeamPreview } | { kind: "problem"; problem: Problem };

function problemOf(e: unknown): Problem {
  if (!(e instanceof ApiError)) return "failed";
  if (e.code === "company_closed") return "closed";
  return ({ 403: "wrongAccount", 404: "missing", 409: "busy", 410: "expired", 429: "limit" } as Record<number, Problem>)[e.status] ?? "failed";
}

export function TeamInvitePage() {
  const [lang] = usePageLang();
  const t = TEAM_INVITE_TEXTS[lang];
  usePageTitle(t.doc);
  // Il token resta in questa scheda e fuori da ?next=, che finirebbe nei log del server a ogni ricarica
  const [token] = useState(() => new URLSearchParams(location.search).get("token") ?? sessionStorage.getItem(PENDING));
  const [state, setState] = useState<State>(
    !token ? { kind: "problem", problem: "noToken" } : { kind: getToken() ? "loading" : "signedOut" },
  );
  const [joining, setJoining] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return;
    sessionStorage.setItem(PENDING, token);
    if (new URLSearchParams(location.search).has("token")) history.replaceState(history.state, "", HERE);
  }, [token]);

  const fail = useCallback((e: unknown) => {
    // accesso scaduto: ci ha già portati al login, che poi torna qui
    if (e instanceof ApiError && e.status === 401) return;
    setState({ kind: "problem", problem: problemOf(e) });
  }, []);

  useEffect(() => {
    if (!token || !getToken()) return;
    let alive = true;
    candidateApi.teamPreview(token).then(
      (preview) => { if (alive) setState({ kind: "ready", preview }); },
      (e: unknown) => { if (alive) fail(e); },
    );
    return () => { alive = false; };
  }, [token, attempt, fail]);

  async function join() {
    setJoining(true);
    try {
      const { token: company } = await candidateApi.joinTeam(token!);
      sessionStorage.removeItem(PENDING);
      saveTokens({ ...storedTokens(), company });
      // ricarica voluta, come OpenCompanyButton: Indietro non torna a un invito già usato
      location.replace("/company");
    } catch (e) {
      fail(e);
      setJoining(false);
    }
  }

  function switchAccount() {
    clearAllTokens();
    navigate(`/login?next=${encodeURIComponent(HERE)}`);
  }

  const next = `?next=${encodeURIComponent(HERE)}`;
  return (
    <PublicLayout title={state.kind === "ready" ? t.invited(state.preview.companyName) : t.title} auth>
      <div className="co-auth-box cp-stack">
        {state.kind === "signedOut" && (
          <>
            <p>{t.start}</p>
            <Link to={`/login${next}`} className="co-btn co-btn-primary co-btn-block">{t.login}</Link>
            <Link to={`/candidate/register${next}`} className="co-btn co-btn-secondary co-btn-block">{t.register}</Link>
          </>
        )}
        {state.kind === "loading" && <p role="status">{t.loading}</p>}
        {state.kind === "ready" && (
          <>
            <p><strong>{state.preview.email}</strong></p>
            <p>{t.role[state.preview.role]}</p>
            <p className="co-caption">{t.saved}</p>
            <button type="button" className="co-btn co-btn-primary co-btn-block" disabled={joining} onClick={() => void join()}>{joining ? t.accepting : t.accept}</button>
          </>
        )}
        {state.kind === "problem" && (
          <>
            <p className="co-alert co-alert-err" role="alert" tabIndex={-1} ref={focusOnMount}>{t[state.problem]}</p>
            {state.problem === "wrongAccount" && <button type="button" className="co-btn co-btn-primary co-btn-block" onClick={switchAccount}>{t.otherAccount}</button>}
            {state.problem === "failed" && <button type="button" className="co-btn co-btn-primary co-btn-block" onClick={() => { setState({ kind: "loading" }); setAttempt((n) => n + 1); }}>{t.retry}</button>}
            {state.problem === "expired" && <OpenCompanyButton label={t.openCompany} />}
            {getToken() && <Link to="/candidate/account" className="co-btn co-btn-secondary co-btn-block">{t.account}</Link>}
          </>
        )}
      </div>
    </PublicLayout>
  );
}
