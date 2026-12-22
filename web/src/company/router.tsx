import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent } from "react";

// Router minimo: location.pathname + history.pushState + evento popstate.
// Restituisce false se la pagina attuale ha chiesto di restare (useLeaveGuard).
export function navigate(path: string, replace = false): boolean {
  if (guard && !guard()) return false;
  if (replace) history.replaceState(null, "", path);
  else history.pushState(null, "", path);
  guardedUrl = location.pathname + location.search;
  window.dispatchEvent(new PopStateEvent("popstate"));
  return true;
}

let guard: (() => boolean) | null = null;
let guardedUrl = "";

/** Finché `active`, chiede `canLeave` prima di cambiare pagina: link, Indietro, ricarica e chiusura della scheda. */
export function useLeaveGuard(active: boolean, canLeave: () => boolean): void {
  useEffect(() => {
    if (!active) return;
    guardedUrl = location.pathname + location.search;
    guard = canLeave;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onUnload);
    return () => {
      guard = null;
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [active, canLeave]);
}

export function usePathname(): string {
  // Oggetto nuovo a ogni navigazione: si ridisegna anche se il percorso è lo stesso
  // (es. dopo il login su /company, quando cambia solo il token salvato).
  const [state, setState] = useState({ path: location.pathname });
  useEffect(() => {
    const on = (e?: PopStateEvent) => {
      // Indietro e Avanti (eventi del browser) cambiano l'indirizzo prima di avvisare: se si resta lo si rimette
      if (e?.isTrusted && guard && !guard()) history.pushState(null, "", guardedUrl);
      else setState({ path: location.pathname });
    };
    window.addEventListener("popstate", on);
    // Gli effetti dei figli girano prima: un redirect al primo render avviene prima che qui si ascolti.
    on();
    return () => window.removeEventListener("popstate", on);
  }, []);
  return state.path;
}

export function Link({ to, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  };
  return (
    <a {...rest} href={to} onClick={onClick} />
  );
}
