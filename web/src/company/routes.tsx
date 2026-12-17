import { useEffect, type ReactNode } from "react";
import "./company.css";
import { AuthPage } from "./AuthPage";
import { ComparePage } from "./ComparePage";
import { DetailPage } from "./DetailPage";
import { GameDetailPage } from "./GameDetailPage";
import { GamesPage } from "./GamesPage";
import { HelpPage } from "./HelpPage";
import { ListPage } from "./ListPage";
import { NotFound } from "./NotFound";
import { OverviewPage } from "./OverviewPage";
import { PrivacyPage } from "./PrivacyPage";
import { Shell } from "./Shell";
import { CreateGamePage, EditGamePage, PositionsPage, ReportsPage, SettingsPage, TeamPage } from "./SoonPages";
import { PRODUCT_NAME } from "./brand";
import { getToken, setUnauthorizedHandler } from "./api";
import { navigate, usePathname } from "./router";

function pageFor(path: string): ReactNode {
  let m: RegExpExecArray | null;
  if (path === "/" || path === "/company") return <OverviewPage />;
  if (path === "/company/candidates") return <ListPage />;
  if ((m = /^\/company\/candidates\/([^/]+)$/.exec(path)))
    return <DetailPage key={m[1]} id={decodeURIComponent(m[1])} />;
  if (path === "/company/compare") return <ComparePage />;
  if (path === "/company/games") return <GamesPage />;
  if (path === "/company/games/new") return <CreateGamePage />;
  if ((m = /^\/company\/games\/([^/]+)\/edit$/.exec(path)))
    return <EditGamePage id={decodeURIComponent(m[1])} />;
  if ((m = /^\/company\/games\/([^/]+)$/.exec(path)))
    return <GameDetailPage id={decodeURIComponent(m[1])} />;
  if (path === "/company/positions") return <PositionsPage />;
  if (path === "/company/reports") return <ReportsPage />;
  if (path === "/company/team") return <TeamPage />;
  if (path === "/company/privacy") return <PrivacyPage />;
  if (path === "/company/settings") return <SettingsPage />;
  if (path === "/company/help") return <HelpPage />;
  return <NotFound />;
}

export default function CompanyRoutes() {
  const path = usePathname().replace(/\/+$/, "") || "/";
  const token = getToken();

  useEffect(() => {
    setUnauthorizedHandler(() => navigate("/company/login", true));
  }, []);

  useEffect(() => {
    if (path === "/company/login" && token) navigate("/company", true);
    else if (path === "/") navigate("/company", true);
  }, [path, token]);

  useEffect(() => {
    // Le pagine con Shell impostano il titolo da sole.
    if (path === "/company/login" || !token) document.title = `Accesso · ${PRODUCT_NAME}`;
  }, [path, token]);

  let content: ReactNode;
  if (path === "/company/login") content = token ? null : <AuthPage />;
  else if (!token) content = <AuthPage />;
  else content = <Shell path={path}>{pageFor(path)}</Shell>;
  return <div className="co-app">{content}</div>;
}
