import type { PauseResult } from "../types/api";

/** Parte di GameApi che serve alla pausa. */
export interface PauseApi {
  pause(): Promise<PauseResult>;
  resume(): Promise<PauseResult>;
}

export interface PauseHooks {
  /** il server ha accettato la pausa. */
  onPaused?: (res: PauseResult) => void;
  /** il server ha ripreso il tempo. */
  onResumed?: (res: PauseResult) => void;
  /** la pausa è stata rifiutata (409 = budget finito) o è fallita. */
  onPauseRefused?: (error: unknown) => void;
  /** la ripresa è fallita: il chiamante può riallineare il timer con getRoom. */
  onResumeFailed?: (error: unknown) => void;
  /** cambia lo stato di pausa del server. */
  onServerPaused?: (paused: boolean) => void;
}

export interface PauseController {
  /** stato di pausa noto del server (cambia solo a risposta ricevuta). */
  readonly serverPaused: boolean;
  /** accoda una pause (se al suo turno il server è già in pausa, non fa nulla). */
  pause(): Promise<void>;
  /** accoda una resume (se al suo turno il server non è in pausa, non fa nulla). */
  resume(): Promise<void>;
  /** si risolve quando tutte le chiamate accodate sono finite. */
  idle(): Promise<void>;
}

/**
 * Coda seriale per pause/resume: mai due chiamate in volo, ordine garantito.
 * Nessuna chiamata viene saltata in base a ciò che l'interfaccia vuole adesso: ogni operazione
 * guarda solo lo stato reale del server al proprio turno, così una "Continua" lascia sempre il server in ripresa.
 */
export function createPauseController(api: PauseApi, hooks: PauseHooks = {}, initialPaused = false): PauseController {
  let serverPaused = initialPaused;
  let chain: Promise<void> = Promise.resolve();

  function setServer(p: boolean) {
    if (serverPaused === p) return;
    serverPaused = p;
    hooks.onServerPaused?.(p);
  }

  function enqueue(op: () => Promise<void>): Promise<void> {
    const next = chain.then(op);
    chain = next.catch(() => {});
    return chain;
  }

  return {
    get serverPaused() {
      return serverPaused;
    },
    pause() {
      return enqueue(async () => {
        if (serverPaused) return;
        try {
          const res = await api.pause();
          setServer(true);
          hooks.onPaused?.(res);
        } catch (e) {
          hooks.onPauseRefused?.(e);
        }
      });
    },
    resume() {
      return enqueue(async () => {
        if (!serverPaused) return;
        try {
          const res = await api.resume();
          setServer(false);
          hooks.onResumed?.(res);
        } catch (e) {
          // resta "in pausa" per il server finché una resume successiva non riesce
          hooks.onResumeFailed?.(e);
        }
      });
    },
    idle() {
      return chain;
    },
  };
}
