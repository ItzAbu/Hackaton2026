import { useEffect, useState, type MouseEvent, type ReactNode } from "react";

// Router minimo: location.pathname + history.pushState + evento popstate.
export function navigate(path: string, replace = false): void {
  if (replace) history.replaceState(null, "", path);
  else history.pushState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function usePathname(): string {
  // Oggetto nuovo a ogni navigazione: si ridisegna anche se il percorso è lo stesso
  // (es. dopo il login su /company, quando cambia solo il token salvato).
  const [state, setState] = useState({ path: location.pathname });
  useEffect(() => {
    const on = () => setState({ path: location.pathname });
    window.addEventListener("popstate", on);
    // Gli effetti dei figli girano prima: un redirect al primo render avviene prima che qui si ascolti.
    on();
    return () => window.removeEventListener("popstate", on);
  }, []);
  return state.path;
}

export function Link({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  };
  return (
    <a href={to} onClick={onClick} className={className}>
      {children}
    </a>
  );
}
