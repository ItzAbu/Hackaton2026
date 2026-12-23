import { lazy, Suspense, useEffect, type ReactNode } from "react";
import "./company.css";
import { ComparePage } from "./ComparePage";
import { DetailPage } from "./DetailPage";
import { GameDetailPage } from "./GameDetailPage";
import { GameEditorPage } from "./GameEditorPage";
import { GamesPage } from "./GamesPage";
import { HelpPage } from "./HelpPage";
import { ListPage } from "./ListPage";
import { NotFound } from "./NotFound";
import { Loader } from "./Loader";
import { OverviewPage } from "./OverviewPage";
import { PrivacyPage } from "./PrivacyPage";
import { LandingPage } from "./landing/LandingPage";
import { PublicPage } from "./landing/PublicPage";
import { RoadmapPage } from "./landing/RoadmapPage";
import { DemoPage } from "./landing/DemoPage";
import { Shell } from "./Shell";
import { PositionsPage, TeamPage } from "./SoonPages";
import { RoomsPage } from "./RoomsPage";
import { SettingsPage } from "./SettingsPage";
import { ReportsPage } from "./reports/ReportsPage";
import { ReviewPage } from "./ReviewPage";
import markUrl from "./brand/skillescape-mark.png";
import { getToken, setUnauthorizedHandler } from "./api";
import { Link, navigate, usePathname } from "./router";
import { goLogin } from "./access";
import { AuthPage } from "./candidate/AuthPage";
import { ResetPage } from "./candidate/ResetPage";
import { CandidateApp } from "./candidate/CandidateApp";
import { AdminApp } from "./admin/AdminApp";
import { GuideLauncher } from "../guide/GuideLauncher";

// Porta con sé gli strumenti del gioco: si scarica solo quando serve
const RoomEditorPage = lazy(() =>
  import("./RoomEditorPage").then(
    (m) => ({ default: m.RoomEditorPage }),
    () => ({ default: () => <p className="co-alert co-alert-err" role="alert">Editor non caricato. Controlla la connessione e ricarica la pagina.</p> }),
  ),
);

// "Chiedi alla guida": porta con sé il runtime degli agenti
const GuidePage = lazy(() =>
  import("../guide/GuidePage").then(
    (m) => ({ default: m.default }),
    () => ({ default: () => <p className="co-alert co-alert-err" role="alert">Guida non caricata. Controlla la connessione e ricarica la pagina.</p> }),
  ),
);

function pageFor(path: string): ReactNode {
  let m: RegExpExecArray | null;
  if (path === "/company") return <OverviewPage />;
  if (path === "/company/candidates") return <ListPage />;
  if ((m = /^\/company\/candidates\/([^/]+)$/.exec(path)))
    return <DetailPage key={m[1]} id={decodeURIComponent(m[1])} />;
  if (path === "/company/compare") return <ComparePage />;
  if (path === "/company/games") return <GamesPage />;
  if (path === "/company/games/new") return <GameEditorPage key="new" />;
  if ((m = /^\/company\/games\/([^/]+)\/edit$/.exec(path)))
    return <GameEditorPage key={m[1]} id={decodeURIComponent(m[1])} />;
  if ((m = /^\/company\/games\/([^/]+)$/.exec(path)))
    return <GameDetailPage key={m[1]} id={decodeURIComponent(m[1])} />;
  if (path === "/company/rooms") return <RoomsPage />;
  // Senza key: dopo il primo salvataggio cambia l'indirizzo ma non la bozza aperta
  if (path === "/company/rooms/new" || (m = /^\/company\/rooms\/([^/]+)\/edit$/.exec(path)))
    return <Suspense fallback={<Loader />}><RoomEditorPage id={m ? decodeURIComponent(m[1]) : undefined} /></Suspense>;
  if (path === "/company/positions") return <PositionsPage />;
  if (path === "/company/reports") return <ReportsPage />;
  if (path === "/company/review") return <ReviewPage />;
  if (path === "/company/team") return <TeamPage />;
  if (path === "/company/privacy") return <PrivacyPage />;
  if (path === "/company/settings") return <SettingsPage />;
  if (path === "/company/help") return <HelpPage />;
  return <NotFound />;
}

// Pagine visibili anche senza accesso: sono testi statici.
function isPublic(path: string): boolean {
  return path === "/" || path === "/privacy" || path === "/help" || path === "/roadmap" || path === "/demo" || path === "/company/privacy" || path === "/company/help";
}

// Il sito ha quattro parti: pubblica ("/", "/privacy", "/help"), aziende ("/company"),
// portale candidato ("/candidate") e amministrazione del servizio ("/admin"). Il gioco è "/play" (frontend).
export default function CompanyRoutes() {
  const path = usePathname().replace(/\/+$/, "") || "/";
  const oldLogin = path === "/company/login" || path === "/candidate/login" || path === "/admin/login";

  // I vecchi indirizzi di accesso portano a quello unico, conservando ?next.
  useEffect(() => {
    if (!oldLogin) return;
    const register = path === "/company/login" && new URLSearchParams(location.search).get("tab") === "register";
    navigate(register ? "/candidate/register?next=company" : `/login${location.search}`, true);
  }, [oldLogin, path]);

  if (oldLogin) return null;
  if (path === "/login") return <div className="co-app"><AuthPage mode="login" /></div>;
  if (path === "/reset") return <div className="co-app"><ResetPage /></div>;
  if (path === "/candidate" || path.startsWith("/candidate/")) return <div className="co-app"><CandidateApp path={path} /></div>;
  if (path === "/admin" || path.startsWith("/admin/")) return <div className="co-app"><AdminApp path={path} /></div>;
  return <CompanyArea path={path} />;
}

function CompanyArea({ path }: { path: string }) {
  const token = getToken();

  useEffect(() => {
    // Favicon del servizio: crea il link se manca.
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.type = "image/png";
    link.href = markUrl;
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(goLogin);
  }, []);

  // Pagine protette senza token: all'accesso unico.
  // Solo /company è protetta: un indirizzo sconosciuto mandato al login tornerebbe qui all'infinito.
  const isCompany = path === "/company" || path.startsWith("/company/");
  const needsLogin = !token && isCompany && !isPublic(path);
  useEffect(() => {
    if (needsLogin) goLogin();
  }, [needsLogin, path]);

  let content: ReactNode;
  if (path === "/") content = <LandingPage />;
  else if (path === "/privacy") content = <PublicPage title="Privacy e dati"><PrivacyPage /></PublicPage>;
  else if (path === "/help") content = <PublicPage title="Aiuto"><HelpPage /></PublicPage>;
  else if (path === "/roadmap") content = <PublicPage title="Roadmap"><RoadmapPage /></PublicPage>;
  else if (path === "/demo") content = <PublicPage title="Prova un gioco"><DemoPage /></PublicPage>;
  else if (path === "/guida" || path === "/skillescape_guide") content = <Suspense fallback={<Loader />}><GuidePage /></Suspense>;
  else if (!token && path === "/company/privacy") content = <PublicPage title="Privacy e dati"><PrivacyPage /></PublicPage>;
  else if (!token && path === "/company/help") content = <PublicPage title="Aiuto"><HelpPage /></PublicPage>;
  else if (!isCompany) content = <PublicPage title="Pagina non trovata"><p><Link to="/">Torna alla home</Link></p></PublicPage>;
  else if (!token) content = null;
  else content = <Shell path={path}>{pageFor(path)}</Shell>;
  return <div className="co-app">{content}{!isCompany && path !== "/guida" && path !== "/skillescape_guide" && <GuideLauncher />}</div>;
}
