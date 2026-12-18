import { useEffect, useState, type ComponentType } from "react";
import { CandidateFlow } from "./candidate/CandidateFlow";
import { Loader } from "./company/Loader";
import { HomePage } from "./pages/HomePage";
import { MessagePage } from "./pages/MessagePage";
import { PadScreen } from "./candidate/pad/PadScreen";

// Rotte della dashboard aziende (squadra backend): caricate solo se il file esiste.
const companyModules = import.meta.glob("./company/routes.tsx");

function useCompanyRoutes(): { loading: boolean; Component: ComponentType | null } {
  const loader = Object.values(companyModules)[0];
  const [state, setState] = useState<{ loading: boolean; Component: ComponentType | null }>({
    loading: !!loader,
    Component: null,
  });
  useEffect(() => {
    if (!loader) return;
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
  }, [loader]);
  return state;
}

export function App() {
  const path = location.pathname;
  const play = /^\/play\/([^/]+)\/?$/.exec(path);
  const company = useCompanyRoutes();

  if (play) return <CandidateFlow token={decodeURIComponent(play[1])} />;
  // telefono-joystick per la modalità VR: /pad/1234 (senza codice chiede le cifre)
  const pad = /^\/pad(?:\/([^/]+))?\/?$/.exec(path);
  if (pad) return <PadScreen initialCode={pad[1] ? decodeURIComponent(pad[1]) : ""} />;
  if (path === "/play" || path.startsWith("/play/")) {
    return <MessagePage title="Link non valido">Controlla di aver aperto il link completo.</MessagePage>;
  }
  if (company.loading) return <Loader variant="screen" />;
  if (company.Component) return <company.Component />;
  return <HomePage />;
}
