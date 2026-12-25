// Pagine dell'area aziende: in un pezzo a parte, chi apre la home non le scarica.
import { lazy, Suspense, type ReactNode } from "react";
import { BiPage } from "./BiPage";
import { ComparePage } from "./ComparePage";
import { DetailPage } from "./DetailPage";
import { GameDetailPage } from "./GameDetailPage";
import { GameEditorPage } from "./GameEditorPage";
import { GamesPage } from "./GamesPage";
import { HelpPage } from "./HelpPage";
import { ListPage } from "./ListPage";
import { Loader } from "./Loader";
import { NotFound } from "./NotFound";
import { OverviewPage } from "./OverviewPage";
import { PositionsPage } from "./PositionsPage";
import { PrivacyPage } from "./PrivacyPage";
import { ReviewPage } from "./ReviewPage";
import { RoomsPage } from "./RoomsPage";
import { SettingsPage } from "./SettingsPage";
import { Shell } from "./Shell";
import { TeamPage } from "./TeamPage";
import { AiPage } from "./ai/AiPage";
import { ReportsPage } from "./reports/ReportsPage";

// Porta con sé gli strumenti del gioco: si scarica solo quando serve
const RoomEditorPage = lazy(() =>
  import("./RoomEditorPage").then(
    (m) => ({ default: m.RoomEditorPage }),
    () => ({ default: () => <p className="co-alert co-alert-err" role="alert">Editor non caricato. Controlla la connessione e ricarica la pagina.</p> }),
  ),
);

function pageFor(path: string): ReactNode {
  let m: RegExpExecArray | null;
  if (path === "/company") return <OverviewPage />;
  if (path === "/company/candidates") return <ListPage />;
  if ((m = /^\/company\/candidates\/([^/]+)$/.exec(path)))
    return <DetailPage key={m[1]} id={decodeURIComponent(m[1])} />;
  if (path === "/company/positions") return <PositionsPage />;
  if (path === "/company/compare") return <ComparePage />;
  if (path === "/company/games") return <GamesPage />;
  if (path === "/company/games/new") return <GameEditorPage key="new" />;
  if (path === "/company/games/ai") return <AiPage />;
  if ((m = /^\/company\/games\/([^/]+)\/edit$/.exec(path)))
    return <GameEditorPage key={m[1]} id={decodeURIComponent(m[1])} />;
  if ((m = /^\/company\/games\/([^/]+)$/.exec(path)))
    return <GameDetailPage key={m[1]} id={decodeURIComponent(m[1])} />;
  if (path === "/company/rooms") return <RoomsPage />;
  // Senza key: dopo il primo salvataggio cambia l'indirizzo ma non la bozza aperta
  if (path === "/company/rooms/new" || (m = /^\/company\/rooms\/([^/]+)\/edit$/.exec(path)))
    return <Suspense fallback={<Loader />}><RoomEditorPage id={m ? decodeURIComponent(m[1]) : undefined} /></Suspense>;
  if (path === "/company/reports") return <ReportsPage />;
  if (path === "/company/review") return <ReviewPage />;
  if (path === "/company/privacy") return <PrivacyPage />;
  if (path === "/company/settings") return <SettingsPage />;
  if (path === "/company/team") return <TeamPage />;
  if (path === "/company/help") return <HelpPage />;
  return <NotFound />;
}

/** Senza accesso si arriva qui solo per le due pagine di testo. */
export function CompanyPages({ path, signedIn }: { path: string; signedIn: boolean }) {
  if (!signedIn) return <BiPage page={path === "/company/help" ? "help" : "privacy"} />;
  return <Shell path={path}>{pageFor(path)}</Shell>;
}
