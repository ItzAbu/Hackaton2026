import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from "react";
import "./company.css";
// Gli stili del portale servono anche ad accesso e nuova password
import "./candidate/candidate.css";
import { LandingPage } from "./landing/LandingPage";
import { BiPage } from "./BiPage";
import { Loader } from "./Loader";
import { getToken, setUnauthorizedHandler } from "./api";
import { PageTop, navigate, usePathname } from "./router";
import { goLogin } from "./access";
import { SiteBackdrop } from "./SiteBackdrop";
import { GuideLauncher } from "../guide/GuideLauncher";

/** Parte del sito scaricata solo quando serve. */
function later<P extends object>(load: () => Promise<ComponentType<P>>, what: string) {
  return lazy(() =>
    load().then(
      (c) => ({ default: c }),
      () => ({ default: (() => <p className="co-alert co-alert-err" role="alert">{what} Controlla la connessione e ricarica la pagina.</p>) as ComponentType<P> }),
    ),
  );
}

const CompanyPages = later(() => import("./CompanyPages").then((m) => m.CompanyPages), "Pagina non caricata.");
const CandidateApp = later(() => import("./candidate/CandidateApp").then((m) => m.CandidateApp), "Pagina non caricata.");
const AdminApp = later(() => import("./admin/AdminApp").then((m) => m.AdminApp), "Pagina non caricata.");
const AuthPage = later(() => import("./candidate/AuthPage").then((m) => m.AuthPage), "Accesso non caricato.");
const ResetPage = later(() => import("./candidate/ResetPage").then((m) => m.ResetPage), "Pagina non caricata.");
// "Chiedi alla guida": porta con sé il runtime degli agenti
const GuidePage = later(() => import("../guide/GuidePage").then((m) => m.default), "Guida non caricata.");

// Pagine visibili anche senza accesso: sono testi statici.
function isPublic(path: string): boolean {
  return path === "/" || path === "/privacy" || path === "/help" || path === "/roadmap" || path === "/demo" || path === "/company/privacy" || path === "/company/help";
}

/** Pagine con la veste del sito e il corridoio dietro: tutte tranne le aree con accesso. */
export function isSite(path: string, companyToken: boolean): boolean {
  if (path === "/company/privacy" || path === "/company/help") return !companyToken;
  return !/^\/(company|admin)(\/|$)|^\/candidate(\/(company|review|account))?$/.test(path);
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
  let area: ReactNode;
  if (path === "/login") area = <AuthPage mode="login" />;
  else if (path === "/reset") area = <ResetPage />;
  else if (path === "/candidate" || path.startsWith("/candidate/")) area = <CandidateApp path={path} />;
  else if (path === "/admin" || path.startsWith("/admin/")) area = <AdminApp path={path} />;
  else area = <CompanyArea path={path} />;
  return (
    <>
      {/* Fuori da Suspense: passando da una pagina all'altra il corridoio non si ricrea. Fuori da .co-app: non ne copre la barra di scorrimento */}
      {isSite(path, !!getToken()) && <SiteBackdrop path={path} />}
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
  else if (path === "/guida" || path === "/skillescape_guide") content = <GuidePage />;
  else if (!token && (path === "/company/privacy" || path === "/company/help")) content = <CompanyPages path={path} signedIn={false} />;
  else if (!isCompany) content = <BiPage page="notFound" />;
  else if (!token) content = null;
  else content = <CompanyPages path={path} signedIn />;
  return <>{content}{!isCompany && path !== "/guida" && path !== "/skillescape_guide" && <GuideLauncher />}</>;
}
