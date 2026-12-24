// Amministrazione del servizio (parte 4 del sito): /admin/**. Token proprio (adminToken).
import { useEffect, useState } from "react";
import { goLogin } from "../access";
import { Link } from "../router";
import { AdminShell } from "./AdminShell";
import { AiPage } from "./AiPage";
import { CandidatesPage } from "./CandidatesPage";
import { CompaniesPage, CompanyDetailPage } from "./CompaniesPage";
import { ContentPage } from "./ContentPage";
import { OverviewPage } from "./OverviewPage";
import { RequestsPage } from "./RequestsPage";
import { RevenuePage } from "./RevenuePage";
import { ReviewsPage } from "./ReviewsPage";
import { getAdminToken } from "./api";
import "./admin.css";

function Routed({ path }: { path: string }) {
  const [detailTitle, setDetailTitle] = useState<string | null>(null);

  if (path === "/admin") return <AdminShell path={path} title="Panoramica"><OverviewPage /></AdminShell>;
  if (path === "/admin/companies") {
    return <AdminShell path={path} title="Aziende"><CompaniesPage /></AdminShell>;
  }
  const m = /^\/admin\/companies\/([^/]+)$/.exec(path);
  if (m) {
    const id = decodeURIComponent(m[1]);
    return (
      <AdminShell
        path={path}
        title={detailTitle ?? "Azienda"}
        crumbs={[{ label: "Aziende", to: "/admin/companies" }, { label: detailTitle ?? "Azienda" }]}
      >
        <CompanyDetailPage key={id} id={id} onTitle={setDetailTitle} />
      </AdminShell>
    );
  }
  if (path === "/admin/candidates") {
    return <AdminShell path={path} title="Candidati"><CandidatesPage /></AdminShell>;
  }
  if (path === "/admin/requests") {
    return <AdminShell path={path} title="Richieste aziende"><RequestsPage /></AdminShell>;
  }
  if (path === "/admin/reviews") return <AdminShell path={path} title="Recensioni"><ReviewsPage /></AdminShell>;
  if (path === "/admin/ai") return <AdminShell path={path} title="IA e API"><AiPage /></AdminShell>;
  if (path === "/admin/revenue") return <AdminShell path={path} title="Guadagni"><RevenuePage /></AdminShell>;
  if (path === "/admin/market") return <AdminShell path={path} title="Mercato"><ContentPage slug="market" /></AdminShell>;
  if (path === "/admin/business-plan") {
    return <AdminShell path={path} title="Business plan"><ContentPage slug="business-plan" /></AdminShell>;
  }
  if (path === "/admin/developer") return <AdminShell path={path} title="Developer"><ContentPage slug="developer" /></AdminShell>;
  if (path === "/admin/updates") return <AdminShell path={path} title="Aggiornamenti"><ContentPage slug="updates" /></AdminShell>;
  return (
    <AdminShell path={path} title="Pagina non trovata">
      <div className="co-card co-empty">
        <p>Questa pagina non esiste.</p>
        <Link to="/admin" className="co-btn co-btn-secondary">Vai alla panoramica</Link>
      </div>
    </AdminShell>
  );
}

export function AdminApp({ path }: { path: string }) {
  const hasToken = !!getAdminToken();

  useEffect(() => {
    if (!hasToken) goLogin();
  }, [hasToken]);

  if (!hasToken) return null;
  return <Routed path={path} />;
}
