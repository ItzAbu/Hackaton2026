// Nucleo della telemetria (senza React): coda, invio a gruppi, eventi automatici.
// Emette solo i tipi di docs/dati.md. Mai mouse grezzo, tasti, webcam, microfono.
import type { GameApi } from "../../services/gameApi";
import { ApiError } from "../../types/api";
import type { EventDataMap, GameEvent, GameEventType } from "../../types/api";
import { onXrChange, xrState } from "../engine/xr/xrState";
import { playMode } from "../input/playMode";

const SEND_EVERY_MS = 5000;
const POSITION_EVERY_MS = 2000;
const MAX_BATCH = 100;
const MIN_GAP_MS = 600; // sotto il limite di 2 chiamate al secondo
const MAX_QUEUE = 2000;
const DISCARD_AFTER_MS = 60_000;
const ISSUE_GAP_MS = 60_000; // tech_issue: al massimo uno al minuto per tipo
const LOW_FPS = 20;

const DEV = import.meta.env.DEV;
function warn(...args: unknown[]) {
  if (DEV) console.warn("[telemetry]", ...args);
}

function storageGet(key: string): string | null {
  try { return sessionStorage.getItem(key); } catch { return null; }
}
function storageSet(key: string, value: string) {
  try { sessionStorage.setItem(key, value); } catch { /* storage pieno o negato: si continua in memoria */ }
}

function newId(): string {
  // randomUUID esiste solo su https o localhost: dall'IP di rete (http) si ripiega su getRandomValues
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export interface CoreOpts {
  getApi: () => GameApi;
  getToken: () => string;
  sessionId: string;
  roomId: string;
  sessionStartMs: number;
}

export class TelemetryCore {
  private queue: GameEvent[] = [];
  private running: Promise<void> | null = null;
  private stopped = false;
  private batchSize = MAX_BATCH;
  private failures = 0;
  private firstFailAt = 0;
  private nextAt = 0;
  private lastSendAt = 0;
  private lastPos: { x: number; z: number } | null = null;
  private awayAt: number | null = null;
  private readonly createdAt = Date.now();
  private timers: number[] = [];
  private readonly queueKey: string;
  private readonly metaKey: string;
  private readonly modeKey: string;
  private readonly issueAt = new Map<string, number>();
  private offXr = () => {};

  constructor(private o: CoreOpts) {
    this.queueKey = `telemetry:queue:${o.sessionId}`;
    this.metaKey = `telemetry:meta:${o.sessionId}`;
    this.modeKey = `telemetry:mode:${o.sessionId}`;
    this.loadQueue();
    this.start();
  }

  // ---- API pubblica ----
  track = <T extends GameEventType>(type: T, data?: EventDataMap[T], ctx?: { puzzleId?: string }): void => {
    if (this.stopped) return;
    const ev: GameEvent = {
      id: newId(),
      t: Math.max(0, Math.round(Date.now() - this.o.sessionStartMs)),
      type,
      roomId: this.o.roomId,
    };
    if (ctx?.puzzleId) ev.puzzleId = ctx.puzzleId;
    if (data !== undefined) ev.data = data;
    this.queue.push(ev);
    if (this.queue.length > MAX_QUEUE) this.queue.splice(0, this.queue.length - MAX_QUEUE);
    this.persist();
  };

  setPosition(x: number, z: number) {
    if (Number.isFinite(x) && Number.isFinite(z)) this.lastPos = { x, z };
  }

  setFps(avgFps: number) {
    if (avgFps < LOW_FPS) this.issue("low_fps");
    if (this.stopped || storageGet(this.metaKey) || !Number.isFinite(avgFps)) return;
    storageSet(this.metaKey, "1");
    const w = window.innerWidth;
    const screenBand: EventDataMap["session_meta"]["screenBand"] =
      w < 768 ? "<768" : w < 1280 ? "768-1279" : w < 1920 ? "1280-1919" : ">=1920";
    const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
    this.track("session_meta", { device: coarse ? "mobile" : "desktop", screenBand, avgFps: Math.max(0, Math.round(avgFps)) });
  }

  flush(): Promise<void> {
    return this.drain(true);
  }

  destroy() {
    if (this.stopped) return;
    for (const id of this.timers) window.clearInterval(id);
    this.timers = [];
    this.offXr();
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("focus", this.onFocus);
    window.removeEventListener("pagehide", this.onPageHide);
    document.removeEventListener("visibilitychange", this.onVisibility);
    // invio finale (chiusura stanza); salta se l'oggetto è nato da un attimo (StrictMode)
    const late = Date.now() - this.createdAt > 1000;
    if (late) void this.drain(true);
    this.stopped = true;
  }

  // ---- avvio ----
  private start() {
    const enterKey = `telemetry:enter:${this.o.sessionId}:${this.o.roomId}`;
    if (!storageGet(enterKey)) {
      storageSet(enterKey, "1");
      this.track("room_enter", {});
    }
    this.timers.push(window.setInterval(() => void this.drain(false), SEND_EVERY_MS));
    this.timers.push(window.setInterval(() => {
      if (this.lastPos) this.track("position_sample", { x: this.lastPos.x, z: this.lastPos.z });
    }, POSITION_EVERY_MS));
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("focus", this.onFocus);
    window.addEventListener("pagehide", this.onPageHide);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.syncMode();
    this.offXr = onXrChange(() => {
      if (xrState.lost) this.issue("xr_exit");
      // hold: sessione in apertura o chiusa dal gioco a fine stanza, la modalità non è cambiata
      if (!xrState.hold) this.syncMode();
    });
    if (this.queue.length) void this.drain(false);
  }

  // ---- modalità e problemi tecnici ----
  private syncMode() {
    const mode = playMode();
    if (storageGet(this.modeKey) === mode) return;
    storageSet(this.modeKey, mode);
    this.track("mode_change", { mode });
  }
  private issue(kind: EventDataMap["tech_issue"]["kind"]) {
    const now = Date.now();
    if (now - (this.issueAt.get(kind) ?? -Infinity) < ISSUE_GAP_MS) return;
    this.issueAt.set(kind, now);
    this.track("tech_issue", { kind });
  }

  // ---- focus ----
  private lost() {
    if (this.awayAt !== null) return;
    this.awayAt = Date.now();
    this.track("focus_lost", {});
  }
  private gained() {
    if (this.awayAt === null) return;
    const msAway = Math.max(0, Math.round(Date.now() - this.awayAt));
    this.awayAt = null;
    this.track("focus_gained", { msAway });
  }
  private onBlur = () => this.lost();
  private onFocus = () => { if (document.visibilityState === "visible") this.gained(); };
  private onVisibility = () => {
    if (document.visibilityState === "hidden") {
      this.lost();
      void this.drain(true);
    } else {
      this.gained();
    }
  };
  private onPageHide = () => { void this.drain(true); };

  // ---- coda ----
  private loadQueue() {
    const raw = storageGet(this.queueKey);
    if (!raw) return;
    try {
      const arr: unknown = JSON.parse(raw);
      if (Array.isArray(arr)) {
        this.queue = arr.filter((e): e is GameEvent =>
          !!e && typeof e === "object" && typeof (e as GameEvent).id === "string" && typeof (e as GameEvent).type === "string",
        );
      }
    } catch { /* contenuto non valido: ignorato */ }
  }

  private persist() {
    if (this.queue.length === 0) {
      try { sessionStorage.removeItem(this.queueKey); } catch { /* ignora */ }
    } else {
      storageSet(this.queueKey, JSON.stringify(this.queue));
    }
  }

  private remove(batch: GameEvent[]) {
    const ids = new Set(batch.map((e) => e.id));
    this.queue = this.queue.filter((e) => !ids.has(e.id));
    this.persist();
  }

  private drain(force: boolean): Promise<void> {
    if (this.running) return force ? this.running.then(() => this.drain(true)) : this.running;
    this.running = this.loop(force).finally(() => { this.running = null; });
    return this.running;
  }

  private async loop(force: boolean): Promise<void> {
    try {
      // Solo gli eventi già in coda: ne nasce uno ogni 2 s e con una rete lenta la coda non si svuoterebbe mai (stanza bloccata su "Salvataggio")
      const last = this.queue.at(-1);
      while (last && this.queue.includes(last)) {
        if (!force && Date.now() < this.nextAt) return;
        const wait = this.lastSendAt + MIN_GAP_MS - Date.now();
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        // rilegge dopo l'attesa: la coda può essere cambiata
        const batch = this.queue.slice(0, this.batchSize);
        if (batch.length === 0) return;
        this.lastSendAt = Date.now();
        try {
          await this.o.getApi().sendEvents(this.o.getToken(), this.o.sessionId, batch);
          this.remove(batch);
          this.failures = 0;
          this.firstFailAt = 0;
          this.nextAt = 0;
        } catch (e) {
          const status = e instanceof ApiError ? e.status : 0;
          if (status === 413) {
            if (batch.length > 1) this.batchSize = Math.max(1, Math.floor(batch.length / 2));
            else this.remove(batch); // un solo evento troppo grande: scartato
            continue;
          }
          warn("invio fallito", e);
          if (e instanceof ApiError && e.code === "network_error") this.issue("network");
          const now = Date.now();
          if (this.firstFailAt === 0) this.firstFailAt = now;
          if ((status === 400 || status === 403 || status === 410) && now - this.firstFailAt >= DISCARD_AFTER_MS) {
            this.remove(batch);
            this.failures = 0;
            this.firstFailAt = 0;
            continue;
          }
          this.failures++;
          const retry = e instanceof ApiError && status === 429 && e.retryAfterSec ? e.retryAfterSec * 1000 : 0;
          const delay = retry || Math.min(60_000, 5000 * 2 ** (this.failures - 1));
          this.nextAt = Date.now() + delay;
          return;
        }
      }
    } catch (e) {
      warn("errore inatteso", e);
    }
  }
}
