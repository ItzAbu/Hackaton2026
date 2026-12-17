import { useCallback, useEffect, useMemo, useRef } from "react";
import type { GameApi } from "../../services/gameApi";
import type { Track } from "../contracts";
import { TelemetryCore } from "./core";

export interface TelemetryOpts {
  api: GameApi;
  token: string;
  sessionId: string;
  roomId: string;
  sessionStartMs: number;
  /** false = nessun consenso/sessione: non emette e non invia nulla. */
  enabled: boolean;
}

export function useTelemetry(opts: TelemetryOpts): {
  track: Track;
  setPosition(x: number, z: number): void;
  setFps(avgFps: number): void;
  flush(): Promise<void>;
} {
  const { enabled, sessionId, roomId, sessionStartMs } = opts;
  const apiRef = useRef(opts.api);
  const tokenRef = useRef(opts.token);
  useEffect(() => {
    apiRef.current = opts.api;
    tokenRef.current = opts.token;
  }, [opts.api, opts.token]);
  const coreRef = useRef<TelemetryCore | null>(null);

  useEffect(() => {
    if (!enabled || !sessionId || !roomId) return;
    const core = new TelemetryCore({
      getApi: () => apiRef.current,
      getToken: () => tokenRef.current,
      sessionId,
      roomId,
      sessionStartMs,
    });
    coreRef.current = core;
    return () => {
      core.destroy();
      if (coreRef.current === core) coreRef.current = null;
    };
  }, [enabled, sessionId, roomId, sessionStartMs]);

  const track = useCallback<Track>((type, data, ctx) => {
    coreRef.current?.track(type, data, ctx);
  }, []);
  const setPosition = useCallback((x: number, z: number) => coreRef.current?.setPosition(x, z), []);
  const setFps = useCallback((avgFps: number) => coreRef.current?.setFps(avgFps), []);
  const flush = useCallback(async () => {
    try { await coreRef.current?.flush(); } catch { /* la telemetria non blocca mai il gioco */ }
  }, []);

  return useMemo(() => ({ track, setPosition, setFps, flush }), [track, setPosition, setFps, flush]);
}
