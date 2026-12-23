// @vitest-environment jsdom
import { act, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { RoomResultScreen } from "./RoomResultScreen";

vi.mock("./OfficeShell", () => ({ OfficeShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("./fullscreen", async (real) => ({
  ...(await real<object>()),
  FullscreenOverlay: () => null,
  fullscreenSupported: () => true,
  requestFullscreenNow: async () => true,
  // scadenza immediata
  useFullscreenGuard: (_on: boolean, onExpire: () => void) => {
    const fired = useRef(false);
    useEffect(() => { if (!fired.current) { fired.current = true; onExpire(); } });
    return { outside: true, secondsLeft: 0 };
  },
}));

it("se la chiusura per scadenza non arriva al server si può riprovare", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const result = { message: "ok" };
  const api = { getPlay: vi.fn().mockResolvedValue({ rooms: [] }), finish: vi.fn().mockRejectedValueOnce(new Error("rete")).mockResolvedValue(result) };
  const onFinished = vi.fn();
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  const outcome = { roomId: "r", level: 1, title: "T", reason: "solved" as const, solved: 1, total: 1, nextRoomId: null };
  await act(async () => root.render(<RoomResultScreen api={api as never} token="t" outcome={outcome} fullscreenRule onEnter={vi.fn()} onFinished={onFinished} />));
  const retry = [...box.querySelectorAll("button")].find((b) => b.textContent === "Riprova")!;
  await act(async () => retry.click());
  expect(onFinished).toHaveBeenCalledWith(result, true);
  await act(async () => root.unmount());
});
