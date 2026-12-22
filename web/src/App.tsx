import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import { Loader } from "./company/Loader";
import { HomePage } from "./pages/HomePage";
import { MessagePage } from "./pages/MessagePage";

// Il gioco porta con sé three.js: si scarica solo sulle pagine /play
const CandidateFlow = lazy<ComponentType<{ token: string }>>(() =>
  import("./candidate/CandidateFlow").then(
    (m) => ({ default: m.CandidateFlow }),
    () => ({ default: () => <MessagePage title="Caricamento non riuscito">Controlla la connessione e ricarica la pagina.</MessagePage> }),
  ),
);

// Rotte della dashboard aziende (squadra backend): caricate solo se il file esiste.
const companyModules = import.meta.glob("./company/routes.tsx");

function useCompanyRoutes(enabled: boolean): { loading: boolean; Component: ComponentType | null } {
  const loader = Object.values(companyModules)[0];
  const [state, setState] = useState<{ loading: boolean; Component: ComponentType | null }>({
    loading: !!loader,
    Component: null,
  });
  useEffect(() => {
    if (!loader || !enabled) return;
    let alive = true;
    loader()
      .then((mod) => {
        const m = mod as Record<string, unknown>;
        const c = (m.default ?? m.CompanyRoutes) as ComponentType | undefined;
        if (alive) setState({ loading: false, Component: typeof c === "function" ? c : null });
      })
      .catch(() => alive && setState({ loading: false, Component: null }));
    return () => {
      alive = false;
    };
  }, [loader, enabled]);
  return state;
}

export function App() {
  const path = location.pathname;
  const play = /^\/play\/([^/]+)\/?$/.exec(path);
  const company = useCompanyRoutes(!play);

  if (play) {
    return (
      <Suspense fallback={<Loader variant="screen" />}>
        <CandidateFlow token={decodeURIComponent(play[1])} />
      </Suspense>
    );
  }
  if (path === "/play" || path.startsWith("/play/")) {
    return <MessagePage title="Link non valido">Controlla di aver aperto il link completo.</MessagePage>;
  }
  if (company.loading) return <Loader variant="screen" />;
  if (company.Component) return <company.Component />;
  return <HomePage />;
}
