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
      // Un link # nella stessa pagina ("Vai al contenuto") non fa perdere nulla: non si chiede
      const moved = location.pathname + location.search !== guardedUrl;
      if (e?.isTrusted && guard && moved && !guard()) history.pushState(null, "", guardedUrl);
      else setState({ path: location.pathname });
    };
    window.addEventListener("popstate", on);
    // Gli effetti dei figli girano prima: un redirect al primo render avviene prima che qui si ascolti.
    on();
    return () => window.removeEventListener("popstate", on);
  }, []);
  return state.path;
}

let shownPath: string | null = null;

/** Percorso nuovo: si torna in cima (o all'ancora) e il fuoco va sul contenuto. Lo scorrimento è su .co-app, non sul documento.
 * Va montato dentro il Suspense, dopo la pagina: così il contenuto c'è già. */
export function PageTop({ path }: { path: string }) {
  useEffect(() => {
    const changed = shownPath !== null && shownPath !== path;
    shownPath = path;
    if (!changed) return;
    const app = document.querySelector<HTMLElement>(".co-app");
    const anchor = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (anchor) anchor.scrollIntoView();
    else app?.scrollTo?.({ top: 0, behavior: "instant" });
    const main = app?.querySelector<HTMLElement>("main");
    // un campo con autofocus nella pagina nuova si tiene il fuoco
    if (!main || main.contains(document.activeElement)) return;
    if (!main.hasAttribute("tabindex")) main.tabIndex = -1;
    main.focus({ preventScroll: true });
  }, [path]);
  return null;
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
