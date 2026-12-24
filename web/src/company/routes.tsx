import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from "react";
import "./company.css";
// Gli stili del portale servono anche ad accesso e nuova password
import "./candidate/candidate.css";
import { useLang } from "../lang";
import { LandingPage } from "./landing/LandingPage";
import { BiPage } from "./BiPage";
import { Loader } from "./Loader";
import { getToken, setUnauthorizedHandler } from "./api";
import { PageTop, navigate, usePathname } from "./router";
import { goLogin } from "./access";
import { SiteBackdrop } from "./SiteBackdrop";
import { GuideLauncher } from "../guide/GuideLauncher";

const FAILED = {
  it: { page: "Pagina non caricata.", login: "Accesso non caricato.", guide: "Guida non caricata.", retry: "Controlla la connessione e ricarica la pagina." },
  en: { page: "The page did not load.", login: "The sign-in page did not load.", guide: "The guide did not load.", retry: "Check your connection and reload the page." },
};
type Part = "page" | "login" | "guide";

function LoadError({ what }: { what: Part }) {
  const [lang] = useLang();
  return <p className="co-alert co-alert-err" role="alert" lang={lang}>{FAILED[lang][what]} {FAILED[lang].retry}</p>;
}

/** Parte del sito scaricata solo quando serve. */
function later<P extends object>(load: () => Promise<ComponentType<P>>, what: Part = "page") {
  return lazy(() =>
    load().then(
      (c) => ({ default: c }),
      () => ({ default: (() => <LoadError what={what} />) as ComponentType<P> }),
    ),
  );
}

const CompanyPages = later(() => import("./CompanyPages").then((m) => m.CompanyPages));
const CandidateApp = later(() => import("./candidate/CandidateApp").then((m) => m.CandidateApp));
const AdminApp = later(() => import("./admin/AdminApp").then((m) => m.AdminApp));
const AuthPage = later(() => import("./candidate/AuthPage").then((m) => m.AuthPage), "login");
const ResetPage = later(() => import("./candidate/ResetPage").then((m) => m.ResetPage));
// La guida porta con sé il runtime degli agenti
const GuidePage = later(() => import("../guide/GuidePage").then((m) => m.default), "guide");
// "Impara giocando": le lezioni si scaricano solo qui, il 3D solo entrando nella stanza
const LearnPage = later(() => import("../learn/LearnPage").then((m) => m.LearnPage));
const LessonPage = later(() => import("../learn/LessonPage").then((m) => m.LessonPage));

// Pagine visibili anche senza accesso: sono testi statici.
function isPublic(path: string): boolean {
  return path === "/" || path === "/privacy" || path === "/help" || path === "/roadmap" || path === "/demo" || path === "/company/privacy" || path === "/company/help";
}

// Il sito ha quattro parti: pubblica ("/", "/privacy", "/help"), aziende ("/company"),
// portale candidato ("/candidate") e amministrazione del servizio ("/admin"). Il gioco è "/play" (frontend).
export default function CompanyRoutes() {
  const path = usePathname().replace(/\/+$/, "") || "/";
  const oldLogin = path === "/company/login" || path === "/candidate/login" || path === "/admin/login";
  // Pagine tolte: chi ha il vecchio indirizzo torna all'inizio
  const removed = path === "/company/positions" || path === "/company/team";

  // I vecchi indirizzi di accesso portano a quello unico, conservando ?next.
  useEffect(() => {
    if (removed) return void navigate("/company", true);
    if (!oldLogin) return;
    const register = path === "/company/login" && new URLSearchParams(location.search).get("tab") === "register";
    navigate(register ? "/candidate/register?next=company" : `/login${location.search}`, true);
  }, [oldLogin, removed, path]);

  if (oldLogin || removed) return null;
  let area: ReactNode;
  if (path === "/login") area = <AuthPage mode="login" />;
  else if (path === "/reset") area = <ResetPage />;
  else if (path === "/candidate" || path.startsWith("/candidate/")) area = <CandidateApp path={path} />;
  else if (path === "/admin" || path.startsWith("/admin/")) area = <AdminApp path={path} />;
  else area = <CompanyArea path={path} />;
  return (
    <>
      {/* Fuori da Suspense: passando da una pagina all'altra il corridoio non si ricrea. Fuori da .co-app: non ne copre la barra di scorrimento */}
      <SiteBackdrop path={path} />
      <div className="co-app">
        <Suspense fallback={<Loader />}>
          {area}
          <PageTop path={path} />
        </Suspense>
      </div>
    </>
  );
}

function CompanyArea({ path }: { path: string }) {
  const token = getToken();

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
  else if (path === "/privacy") content = <BiPage page="privacy" />;
  else if (path === "/help") content = <BiPage page="help" />;
  else if (path === "/roadmap") content = <BiPage page="roadmap" />;
  else if (path === "/demo") content = <BiPage page="demo" />;
  else if (path === "/impara") content = <LearnPage />;
  else if (path.startsWith("/impara/")) content = <LessonPage key={path} id={path.slice("/impara/".length)} />;
  else if (path === "/guida" || path === "/skillescape_guide") content = <GuidePage />;
  else if (!token && (path === "/company/privacy" || path === "/company/help")) content = <CompanyPages path={path} signedIn={false} />;
  else if (!isCompany) content = <BiPage page="notFound" />;
  else if (!token) content = null;
  else content = <CompanyPages path={path} signedIn />;
  return <>{content}{!isCompany && path !== "/guida" && path !== "/skillescape_guide" && <GuideLauncher />}</>;
}
