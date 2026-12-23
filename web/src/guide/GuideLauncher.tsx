// Pulsante "Chat con la guida" delle pagine pubbliche: apre la guida in una finestra, nella stessa pagina.
import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import { TEXT, useGuideLang, type Lang } from "./i18n";
import "./launcher.css";

// Il runtime degli agenti si scarica solo quando la finestra si apre
const GuideApp = lazy(() =>
  import("./GuidePage").then(
    (m) => ({ default: m.GuideApp }),
    () => ({ default: () => <p className="co-alert co-alert-err" role="alert">Guida non caricata. Ricarica la pagina. / Guide not loaded. Reload the page.</p> }),
  ),
);

export function GuideLauncher() {
  const [lang] = useGuideLang();
  const [open, setOpen] = useState(false);
  // Dopo la prima apertura la guida resta montata: chiudendo non si perdono conversazione e consensi
  const [opened, setOpened] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={button} type="button" className="co-btn co-btn-primary gl-open" lang={lang} aria-haspopup="dialog" onClick={() => { setOpen(true); setOpened(true); }}>
        {TEXT[lang].launcher}
      </button>
      {opened && <Window open={open} lang={lang} onClosed={() => { setOpen(false); button.current?.focus(); }} />}
    </>
  );
}

// <dialog> nativa come in Dialogs.tsx: focus dentro e finestre della guida impilate sopra
function Window({ open, lang, onClosed }: { open: boolean; lang: Lang; onClosed(): void }) {
  const t = TEXT[lang];
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current;
    if (open) d?.showModal();
    return () => d?.close();
  }, [open]);
  // Chiusa prima: finché è modale il pulsante sotto non può ricevere il focus
  const close = () => {
    ref.current?.close();
    onClosed();
  };
  return (
    <dialog
      ref={ref}
      className="gl-window"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gl-title"
      lang={lang}
      // React fa risalire qui anche gli eventi delle finestre di consenso e conferma: si ignorano
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); close(); } }}
      onClose={(e) => { if (e.target === e.currentTarget && !e.currentTarget.open) onClosed(); }}
    >
      <header className="gl-head">
        <h2 id="gl-title">{t.title}</h2>
        <button type="button" className="co-btn" onClick={close}>{t.close}</button>
      </header>
      <div className="lp gl-body">
        <Suspense fallback={<p role="status">{t.loading}</p>}>
          <GuideApp autoFocus active={open} />
        </Suspense>
      </div>
    </dialog>
  );
}
