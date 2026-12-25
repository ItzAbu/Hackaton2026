// Area utente (parte 3 del sito): account unico per candidati e per chi registra un'azienda.
import { BrandLogo } from "../brand/Logo";
import { Loader } from "../ui";
import { useEffect, useState, type ReactNode } from "react";
import "./candidate.css";
import { goLogin } from "../access";
import { BiPage } from "../BiPage";
import { Link } from "../router";
import { candidateApi, getToken, logout, type Account } from "./api";
import { AuthPage } from "./AuthPage";
import { InboxPage } from "./InboxPage";
import { VerifyPage } from "./VerifyPage";
import { ReviewPage } from "./ReviewPage";
import { AccountPage } from "./AccountPage";
import { CompanyPage } from "./CompanyPage";
import { TeamInvitePage } from "./TeamInvitePage";


// Azienda e recensione si aprono da Account: i loro indirizzi restano validi
const NAV: { to: string; label: string; inside: string[] }[] = [
  { to: "/candidate", label: "Inviti", inside: [] },
  { to: "/candidate/account", label: "Account", inside: ["/candidate/company", "/candidate/review"] },
];

function TopBar({ path, account }: { path: string; account: Account }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="cp-top">
      <div className="cp-top-in">
        <Link to="/" className="cp-brand">
          <BrandLogo height={34} />
          <span className="cp-brand-sub">Area utente</span>
        </Link>
        <nav className="cp-nav" aria-label="Area utente">
          {NAV.map((n) => {
            const active = path === n.to || n.inside.includes(path);
            return (
              <Link key={n.to} to={n.to} className={`cp-nav-item${active ? " cp-nav-active" : ""}`} aria-current={path === n.to ? "page" : active || undefined}>
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="cp-user">
          <button
            type="button"
            className="cp-userbtn"
            aria-haspopup="true"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="cp-username">{account.name}</span>
          </button>
          {open && (
            <div className="cp-menu">
              <p className="cp-caption">{account.email}</p>
              <Link to="/" className="co-btn co-btn-secondary">Torna al sito</Link>
              <button type="button" className="co-btn co-btn-secondary" onClick={logout}>
                Esci
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function Protected({ path, children }: { path: string; children: (account: Account) => ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const token = getToken();

  useEffect(() => {
    if (!token) {
      goLogin();
      return;
    }
    let alive = true;
    candidateApi
      .me()
      .then((r) => alive && setAccount(r.account))
      .catch(() => {
        // il 401 è già gestito (logout); per altri errori resta il caricamento
      });
    return () => {
      alive = false;
    };
  }, [token, path]);

  if (!token) return null;
  if (!account) {
    return (
      <div className="cp-app">
        <Loader variant="page" />
      </div>
    );
  }
  return (
    <div className="cp-app">
      <a href="#cp-main" className="co-skip">Vai al contenuto</a>
      <TopBar path={path} account={account} />
      <main id="cp-main" className="cp-main" tabIndex={-1}>
        {children(account)}
      </main>
    </div>
  );
}

export function CandidateApp({ path }: { path: string }) {
  if (path === "/candidate/register") return <AuthPage mode="register" />;
  if (path === "/candidate/verify") return <VerifyPage />;
  if (path === "/candidate/team") return <TeamInvitePage />;
  if (path === "/candidate") return <Protected path={path}>{(a) => <InboxPage account={a} />}</Protected>;
  if (path === "/candidate/company") return <Protected path={path}>{() => <CompanyPage />}</Protected>;
  if (path === "/candidate/review") return <Protected path={path}>{() => <ReviewPage />}</Protected>;
  if (path === "/candidate/account") return <Protected path={path}>{(a) => <AccountPage account={a} />}</Protected>;
  return <BiPage page="notFound" />;
}
