import { useEffect, useState, type FormEvent } from "react";
import { saveTokens, storedTokens } from "./access";
import { ApiError, api } from "./api";
import { PlanSection } from "./PlanSection";
import { Link } from "./router";
import { TEAM_ROLE, useAccess } from "./team";
import type { Company, TeamRole } from "./types";
import { ErrorBox, Loader, useToast } from "./ui";

const MAX_NAME = 120;
const MIN_PASSWORD = 10;
const MAX_PASSWORD = 200;

// Evento "company-name" (detail: nuovo nome) letto da Shell.tsx per aggiornare la barra senza ricaricare.
const COMPANY_NAME_EVENT = "company-name";

function errorText(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === "invalid_password") return "La password attuale non è corretta.";
    if (e.status === 429) return "Troppi tentativi. Riprova tra qualche minuto.";
  }
  return e instanceof Error ? e.message : "Operazione non riuscita. Riprova.";
}

export function SettingsPage() {
  const { own, role, email } = useAccess();
  return own || !role ? <OwnerSettings /> : <MemberSettings role={role} email={email} />;
}

/** Selezionatore e sola lettura: dati e piano li cambia il titolare, la password è quella del proprio account. */
function MemberSettings({ role, email }: { role: TeamRole; email?: string }) {
  return (
    <section className="co-card" aria-labelledby="set-me-h">
      <h2 id="set-me-h" className="co-h2">Il tuo accesso</h2>
      <dl className="co-dl">
        <dt>Email</dt><dd>{email}</dd>
        <dt>Ruolo</dt><dd>{TEAM_ROLE[role].label}. {TEAM_ROLE[role].can}</dd>
        <dt>Password</dt><dd>È quella del tuo account: <Link to="/reset">scegli una password nuova</Link>.</dd>
      </dl>
      <p className="co-top">Dati dell'azienda e piano li vede e li cambia solo il titolare. Vedi <Link to="/company/team">chi c'è nel team</Link>.</p>
    </section>
  );
}

function OwnerSettings() {
  const [company, setCompany] = useState<Company | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [name, setName] = useState("");
  const [nameErr, setNameErr] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pwErr, setPwErr] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);
  const toast = useToast();

  useEffect(() => {
    let live = true;
    api.me().then(
      (r) => {
        if (!live) return;
        setCompany(r.company);
        setName(r.company.name);
      },
      (e: unknown) => {
        if (live) setLoadErr(errorText(e));
      },
    );
    return () => { live = false; };
  }, [attempt]);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 1 || n.length > MAX_NAME) {
      setNameErr(`Il nome deve avere tra 1 e ${MAX_NAME} caratteri.`);
      return;
    }
    setNameErr(null);
    setSavingName(true);
    try {
      const r = await api.updateName(n);
      setCompany(r.company);
      setName(r.company.name);
      window.dispatchEvent(new CustomEvent(COMPANY_NAME_EVENT, { detail: r.company.name }));
      toast.show("Nome azienda aggiornato.");
    } catch (err) {
      setNameErr(errorText(err));
    } finally {
      setSavingName(false);
    }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    if (next.length < MIN_PASSWORD || next.length > MAX_PASSWORD) {
      setPwErr(`La nuova password deve avere tra ${MIN_PASSWORD} e ${MAX_PASSWORD} caratteri.`);
      return;
    }
    if (next !== confirm) {
      setPwErr("La conferma non coincide con la nuova password.");
      return;
    }
    setPwErr(null);
    setSavingPw(true);
    try {
      // Il cambio chiude tutte le sessioni: qui si continua con i token nuovi
      saveTokens({ ...storedTokens(), ...(await api.changePassword(current, next)) });
      setCurrent("");
      setNext("");
      setConfirm("");
      toast.show("Password cambiata.");
    } catch (err) {
      setPwErr(errorText(err));
    } finally {
      setSavingPw(false);
    }
  }

  if (loadErr) {
    return <ErrorBox message={loadErr} onRetry={() => { setLoadErr(null); setAttempt((a) => a + 1); }} />;
  }
  if (!company) return <Loader />;

  return (
    <div className="co-form" style={{ maxWidth: 640 }}>
      <section className="co-card" aria-labelledby="set-company-h">
        <h2 id="set-company-h" className="co-h2">Dati azienda</h2>
        <form onSubmit={(e) => void saveName(e)} className="co-form">
          <label className="co-field">
            <span>Nome azienda</span>
            <input
              value={name}
              maxLength={MAX_NAME}
              required
              autoComplete="organization"
              onChange={(e) => setName(e.target.value)}
              aria-invalid={nameErr ? true : undefined}
              aria-describedby={nameErr ? "set-name-err" : undefined}
            />
          </label>
          <label className="co-field">
            <span>Email (non modificabile)</span>
            <input value={company.email} readOnly />
          </label>
          {nameErr && <p id="set-name-err" className="co-alert co-alert-err" role="alert">{nameErr}</p>}
          <div className="co-actions">
            <button type="submit" className="co-btn co-btn-primary" disabled={savingName}>
              {savingName ? "Salvataggio..." : "Salva nome"}
            </button>
          </div>
        </form>
      </section>

      <section className="co-card" aria-labelledby="set-pw-h">
        <h2 id="set-pw-h" className="co-h2">Cambia password</h2>
        <form onSubmit={(e) => void savePassword(e)} className="co-form">
          <label className="co-field">
            <span>Password attuale</span>
            <input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
          </label>
          <label className="co-field">
            <span>Nuova password (da {MIN_PASSWORD} a {MAX_PASSWORD} caratteri)</span>
            <input type="password" autoComplete="new-password" required minLength={MIN_PASSWORD} maxLength={MAX_PASSWORD} value={next} onChange={(e) => setNext(e.target.value)} />
          </label>
          <label className="co-field">
            <span>Conferma nuova password</span>
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD}
              maxLength={MAX_PASSWORD}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              aria-invalid={pwErr ? true : undefined}
              aria-describedby={pwErr ? "set-pw-err" : undefined}
            />
          </label>
          {pwErr && <p id="set-pw-err" className="co-alert co-alert-err" role="alert">{pwErr}</p>}
          <div className="co-actions">
            <button type="submit" className="co-btn co-btn-primary" disabled={savingPw}>
              {savingPw ? "Aggiornamento..." : "Cambia password"}
            </button>
          </div>
        </form>
      </section>

      <PlanSection onToast={toast.show} />
      {toast.node}
    </div>
  );
}
