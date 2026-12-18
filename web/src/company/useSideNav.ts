import { useEffect, useRef, useState } from "react";

// Sopra i 900 px la barra è aperta e si chiude solo con le 3 linee; sotto è un menu a comparsa.
const isWide = () => window.matchMedia("(min-width: 901px)").matches;

export function useSideNav(path: string) {
  const [open, setOpen] = useState(isWide);
  const ref = useRef<HTMLElement>(null);
  const closeIfNarrow = () => { if (!isWide()) setOpen(false); };

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(closeIfNarrow, [path]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || isWide()) return;
      setOpen(false);
      ref.current?.querySelector<HTMLElement>(".co-menu-toggle")?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) closeIfNarrow();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return { navOpen: open, sideRef: ref, toggleNav: () => setOpen((v) => !v), closeIfNarrow };
}
