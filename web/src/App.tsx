import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import { Loader } from "./company/Loader";
import { MessagePage } from "./pages/MessagePage";

const LOAD_FAILED = {
  it: { title: "Caricamento non riuscito", text: "Controlla la connessione e ricarica la pagina." },
  en: { title: "The page did not load", text: "Check your connection and reload the page." },
};
const BAD_LINK = {
  it: { title: "Link non valido", text: "Controlla di aver aperto il link completo." },
  en: { title: "Invalid link", text: "Check that you opened the whole link." },
};

// Il gioco porta con sé three.js: si scarica solo sulle pagine /play
const CandidateFlow = lazy<ComponentType<{ token: string }>>(() =>
  import("./candidate/CandidateFlow").then(
    (m) => ({ default: m.CandidateFlow }),
    () => ({ default: () => <MessagePage {...LOAD_FAILED} /> }),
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
    return <MessagePage {...BAD_LINK} />;
  }
  if (company.loading) return <Loader variant="page" />;
  if (company.Component) return <company.Component />;
  return <MessagePage {...LOAD_FAILED} />;
}
