import { useEffect } from "react";
import "./company.css";
import { AuthPage } from "./AuthPage";
import { DetailPage } from "./DetailPage";
import { ListPage } from "./ListPage";
import { getToken, setUnauthorizedHandler } from "./api";
import { Link, navigate, usePathname } from "./router";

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

  let content;
  if (path === "/company/login") {
    content = token ? null : <AuthPage />;
  } else if (path === "/" || path === "/company") {
    content = token ? <ListPage /> : <AuthPage />;
  } else {
    const m = /^\/company\/candidates\/([^/]+)$/.exec(path);
    if (m) content = token ? <DetailPage key={m[1]} id={decodeURIComponent(m[1])} /> : <AuthPage />;
    else
      content = (
        <main className="co-page">
          <h1>Pagina non trovata</h1>
          <Link to="/company">Vai all'elenco dei candidati</Link>
        </main>
      );
  }
  return <div className="co-app">{content}</div>;
}
