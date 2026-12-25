// @vitest-environment jsdom
// Richieste del candidato: schermata finale della prova e area utente.
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EndScreen } from "../../candidate/EndScreen";
import type { GameApi } from "../../services";
import { ApiError, type CandidateRequest, type FinishResult, type PlayInfo } from "../../types/api";
import type { Invite } from "./api";
import { InviteRow } from "./InboxPage";

vi.mock("../../candidate/OfficeShell", () => ({ OfficeShell: ({ children }: { children: ReactNode }) => <main>{children}</main> }));

const request = (kind: CandidateRequest["kind"], status: CandidateRequest["status"] = "open"): CandidateRequest =>
  ({ kind, status, createdAt: "2026-12-23T10:00:00Z", closedAt: status === "done" ? "2026-12-24T10:00:00Z" : null });
const api = { requests: vi.fn(), request: vi.fn(), feedback: vi.fn(), report: vi.fn() };
const result = { roomsSolved: 1, roomsTotal: 5, solvedCount: 1, totalPuzzles: 5, durationSec: 60, message: "" } as FinishResult;
let root: Root, box: HTMLElement;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.resetAllMocks();
  api.report.mockRejectedValue(new ApiError(404, "not_found", "no"));
  vi.stubGlobal("confirm", vi.fn(() => true));
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(() => { act(() => root.unmount()); box.remove(); vi.unstubAllGlobals(); });

const show = async (node: ReactNode) => { await act(async () => root.render(node)); };
const end = (companyName = "Acme", candidateName = "Giulia") =>
  show(<EndScreen api={api as unknown as GameApi} token="t" info={{ companyName, candidateName } as PlayInfo} result={result} />);
const button = (label: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === label);
const click = (label: string) => act(async () => button(label)!.click());

it("fine prova: conferma, invio e stato; senza conferma non parte nulla", async () => {
  api.requests.mockResolvedValue({ requests: [] });
  api.request.mockResolvedValue({ request: request("review") });
  await end();
  vi.mocked(window.confirm).mockReturnValueOnce(false);
  await click("Chiedi una revisione");
  expect(api.request).not.toHaveBeenCalled();
  await click("Chiedi una revisione");
  expect(api.request).toHaveBeenCalledWith("t", "review");
  expect(button("Chiedi una revisione")).toBeUndefined();
  expect(document.activeElement!.textContent).toBe("Hai chiesto una revisione il 23 dicembre 2026. La fa una persona di Acme.");
  expect(button("Chiedi la cancellazione dei dati")).toBeDefined();
});

it("fine prova: richiesta già aperta, e una già fatta che si può rifare", async () => {
  api.requests.mockResolvedValue({ requests: [request("deletion"), request("review", "done")] });
  await end();
  expect(box.textContent).toContain("Hai chiesto la cancellazione dei dati il 23 dicembre 2026");
  expect(box.textContent).toContain("La revisione chiesta il 23 dicembre 2026 è stata fatta");
  expect(button("Chiedi la cancellazione dei dati")).toBeUndefined();
  expect(button("Chiedi una revisione")).toBeDefined();
});

it("fine prova: errore d'invio detto, pulsante ancora lì", async () => {
  api.requests.mockResolvedValue({ requests: [] });
  api.request.mockRejectedValue(new ApiError(0, "network_error", "Connessione al server non riuscita."));
  await end();
  await click("Chiedi la cancellazione dei dati");
  expect(box.querySelector("[role=alert]")!.textContent).toBe("Connessione al server non riuscita.");
  expect(button("Chiedi la cancellazione dei dati")!.disabled).toBe(false);
});

it("fine prova: rete caduta, si riprova; server precedente o demo, niente pulsanti", async () => {
  api.requests.mockRejectedValueOnce(new ApiError(0, "network_error", "rete")).mockResolvedValueOnce({ requests: [] });
  await end();
  await click("Riprova");
  expect(button("Chiedi una revisione")).toBeDefined();

  api.requests.mockRejectedValue(new ApiError(404, "not_found", "no"));
  await act(async () => root.render(null));
  await end();
  expect(button("Chiedi una revisione")).toBeUndefined();
  expect(button("Riprova")).toBeUndefined();

  api.requests.mockClear();
  await act(async () => root.render(null));
  await end("SkillEscape", "Candidato demo");
  expect(api.requests).not.toHaveBeenCalled();
  expect(button("Chiedi la cancellazione dei dati")).toBeUndefined();
});

it("area utente: revisione a prova conclusa, cancellazione dal consenso, nulla con un server precedente", async () => {
  const row = (more: Partial<Invite>) => show(<InviteRow invite={{
    id: "1", companyName: "Acme", roomTitle: "R", status: "completed", invitedAt: "2026-12-01", expiresAt: "2026-12-30", finishedAt: null, playUrl: null, requests: [], ...more,
  }} />);
  const labels = () => [...box.querySelectorAll("button")].map((b) => b.textContent);
  await row({});
  expect(labels()).toEqual(["Chiedi una revisione", "Chiedi la cancellazione dei dati"]);
  await row({ status: "expired", finishedAt: "2026-12-02" });
  expect(labels()).toHaveLength(2);
  await row({ status: "consented" });
  expect(labels()).toEqual(["Chiedi la cancellazione dei dati"]);
  await row({ status: "invited" });
  expect(labels()).toEqual([]);
  await row({ requests: undefined });
  expect(labels()).toEqual([]);
  expect(box.textContent).toContain("Per spiegazioni, revisione o cancellazione scrivi");
});
