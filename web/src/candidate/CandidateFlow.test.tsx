// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "../types/api";
import { CandidateFlow } from "./CandidateFlow";

const api = vi.hoisted(() => ({ getPlay: vi.fn(), finish: vi.fn(), feedback: vi.fn(), requests: vi.fn() }));
vi.mock("../services", () => ({ loadApi: async () => api }));
vi.mock("./GameScreen", () => ({ GameScreen: (p: { fullscreenRule: boolean; flat?: boolean }) => <p>STANZA{p.fullscreenRule && " con regola"}{p.flat && " senza 3D"}</p> }));
vi.mock("./fullscreen", async (real) => ({ ...(await real<object>()), fullscreenSupported: () => true, requestFullscreenNow: async () => false }));
const gpu = vi.hoisted(() => ({ on: true }));
vi.mock("./webgl", () => ({ hasWebGL: () => gpu.on, NO_WEBGL_TEXT: "" }));
vi.mock("./IntroScreen", () => ({ IntroScreen: () => null }));
vi.mock("./RoomResultScreen", () => ({ RoomResultScreen: () => null }));
vi.mock("./MusicControls", () => ({ MusicToggle: () => null }));
vi.mock("./OfficeShell", () => ({ OfficeShell: ({ title, children }: { title: string; children: React.ReactNode }) => <main><h1>{title}</h1>{children}</main> }));

let root: Root, box: HTMLElement;
const text = () => box.textContent!;
async function open(status: string) {
  api.getPlay.mockResolvedValue({ status, candidateName: "Giulia Rossi", companyName: "Acme", rooms: [], languages: [], role: { id: "sviluppatore" } });
  await act(async () => root.render(<CandidateFlow token="t" />));
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.resetAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); });

it.each(["finished", "expired"])("ricaricando a prova chiusa (%s) torna il riepilogo, senza punteggio", async (status) => {
  api.finish.mockResolvedValue({ roomsSolved: 2, roomsTotal: 5, solvedCount: 7, totalPuzzles: 15, durationSec: 65, message: "Grazie Giulia!" });
  await open(status);
  expect(text()).toContain("Grazie per aver partecipato");
  expect(text()).toContain("2 su 5");
  expect(text()).toContain("Cosa succede adesso");
  expect(text()).not.toMatch(/punteggio:|punti/i);
});

it("se il riepilogo non arriva resta il messaggio di prova conclusa", async () => {
  api.finish.mockRejectedValue(new ApiError(0, "network_error", "rete"));
  await open("finished");
  expect(text()).toContain("Partita già conclusa");
});

it("azienda chiusa: lo si dice senza proporre di riprovare", async () => {
  api.getPlay.mockRejectedValue(new ApiError(403, "company_closed", "L'azienda non è più attiva"));
  api.requests.mockRejectedValue(new ApiError(403, "consent_required", "no"));
  await act(async () => root.render(<CandidateFlow token="t" />));
  expect(text()).toContain("Prova non più disponibile");
  expect(box.querySelector("button")).toBeNull();
});

it("questionario già inviato: dopo la ricarica il server lo rifiuta e il modulo si chiude", async () => {
  api.finish.mockResolvedValue({ roomsSolved: 0, roomsTotal: 5, solvedCount: 0, totalPuzzles: 15, durationSec: 1, message: "" });
  api.feedback.mockRejectedValue(new ApiError(409, "conflict", "Questionario già inviato"));
  await open("finished");
  for (const i of box.querySelectorAll<HTMLInputElement>("input[value='3']")) await act(async () => i.click());
  await act(async () => box.querySelector<HTMLButtonElement>("button[type=submit]")!.click());
  expect(api.feedback).toHaveBeenCalledTimes(1);
  expect(box.querySelector("form")).toBeNull();
});

it("in ripresa valgono i 30 secondi: scaduti, la prova si chiude", async () => {
  // il vero useFullscreenGuard guarda il documento: qui lo schermo intero esiste ma non è attivo
  Object.defineProperty(document, "fullscreenEnabled", { value: true, configurable: true });
  document.documentElement.requestFullscreen = async () => {};
  vi.useFakeTimers();
  try {
    api.finish.mockResolvedValue({ roomsSolved: 1, roomsTotal: 5, solvedCount: 3, totalPuzzles: 15, durationSec: 65, message: "" });
    api.getPlay.mockResolvedValue({
      status: "playing", candidateName: "G", companyName: "Acme", languages: [], rooms: [], session: { sessionId: "s", currentRoomId: "r2" },
    });
    // link aperto in un'altra scheda o su un altro dispositivo: nessun conto, la partita vera non si tocca
    await act(async () => root.render(<CandidateFlow token="t" />));
    await act(async () => vi.advanceTimersByTime(60_000));
    expect(text()).toContain("Riprendi la prova");
    expect(box.querySelector("[role=timer]")).toBeNull();
    expect(api.finish).not.toHaveBeenCalled();
    // qui si riprende, poi si ricarica: il conto parte
    await act(async () => box.querySelector<HTMLButtonElement>(".gm-actions button")!.click());
    await act(async () => root.render(<CandidateFlow key="ricarica" token="t" />));
    await act(async () => vi.advanceTimersByTime(29_000));
    expect(box.querySelector("[role=timer]")!.textContent).toBe("1");
    expect(api.finish).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(1_500));
    expect(api.finish).toHaveBeenCalledTimes(1);
    expect(text()).toContain("Grazie per aver partecipato");
  } finally {
    vi.useRealTimers();
    Reflect.deleteProperty(document, "fullscreenEnabled");
    Reflect.deleteProperty(document.documentElement, "requestFullscreen");
  }
});

it("a partita iniziata la stanza si monta solo dopo il clic su Riprendi", async () => {
  api.getPlay.mockResolvedValue({
    status: "playing", candidateName: "G", companyName: "Acme", languages: [], role: { id: "elettricista" },
    rooms: [{ id: "r2", title: "Quadro", timeLimitSec: 600, puzzleCount: 3, status: "playing", level: 2 }],
    session: { sessionId: "s", currentRoomId: "r2" },
  });
  await act(async () => root.render(<CandidateFlow token="t" />));
  expect(text()).toContain("Riprendi la prova");
  expect(text()).not.toContain("STANZA");
  await act(async () => box.querySelector<HTMLButtonElement>(".gm-actions button")!.click());
  expect(text()).toContain("STANZA");
  // schermo intero rifiutato: nessun conto alla rovescia
  expect(text()).not.toContain("con regola");
  expect(text()).not.toContain("senza 3D");
});

it.each([true, false])("si riprende anche senza 3D (WebGL: %s)", async (on) => {
  gpu.on = on;
  try {
    api.getPlay.mockResolvedValue({ status: "playing", candidateName: "G", companyName: "Acme", languages: [], rooms: [], session: { sessionId: "s", currentRoomId: "r2" } });
    await act(async () => root.render(<CandidateFlow token="t" />));
    const buttons = [...box.querySelectorAll<HTMLButtonElement>(".gm-actions button")];
    expect(buttons.map((b) => b.textContent)).toEqual(on ? ["Riprendi la prova", "Riprendi senza 3D"] : ["Riprendi senza 3D"]);
    await act(async () => buttons.at(-1)!.click());
    expect(text()).toContain("STANZA senza 3D");
    expect(JSON.stringify({ ...sessionStorage, ...localStorage })).not.toMatch(/flat|3d/i);
  } finally { gpu.on = true; }
});

it("pagina in inglese: la demo è in inglese e senza i 30 secondi, l'invito resta in italiano", async () => {
  Object.defineProperty(document, "fullscreenEnabled", { value: true, configurable: true });
  document.documentElement.requestFullscreen = async () => {};
  localStorage.setItem("skillescape.lang", "en");
  sessionStorage.setItem("playing:s", "1");
  const play = {
    status: "playing", candidateName: "Candidato demo", companyName: "SkillEscape", languages: [], role: { id: "sviluppatore" }, consent: {},
    rooms: [{ id: "r1", title: "Stagista (prova)" }], session: { sessionId: "s", currentRoomId: "r1" },
  };
  try {
    api.getPlay.mockResolvedValue({ ...play, en: { consentText: "", roleTitle: "Developer", rooms: { r1: "Intern (demo)" } } });
    await act(async () => root.render(<CandidateFlow token="t" />));
    expect(text()).toContain("Resume the test");
    expect(text()).toContain("Intern (demo)");
    expect(text()).not.toContain("30");
    expect(box.querySelector("[role=timer]")).toBeNull();
    expect(document.documentElement.lang).toBe("en");

    api.getPlay.mockResolvedValue({ ...play, candidateName: "Giulia Rossi", companyName: "Acme" });
    await act(async () => root.render(<CandidateFlow key="invito" token="t" />));
    expect(text()).toContain("Riprendi la prova");
    expect(text()).toContain("30 secondi");
    expect(document.documentElement.lang).toBe("it");
  } finally {
    localStorage.removeItem("skillescape.lang");
    Reflect.deleteProperty(document, "fullscreenEnabled");
    Reflect.deleteProperty(document.documentElement, "requestFullscreen");
  }
});

it("lingua: la scelta c'è solo se il server manda l'inglese, consenso compreso", async () => {
  const info = {
    status: "invited", candidateName: "Giulia Rossi", companyName: "Acme", languages: [], role: { id: "elettricista", title: "Elettricista" },
    rooms: [{ id: "el-apprendista", title: "Apprendista", level: 1, puzzleCount: 3, timeLimitSec: 360 }], consent: { version: "v5", text: "Prima di iniziare" },
  };
  localStorage.setItem("skillescape.lang", "en");
  api.getPlay.mockResolvedValue(info);
  await act(async () => root.render(<CandidateFlow token="t" />));
  expect(text()).toContain("Prima di iniziare");
  expect(box.querySelector(".gm-langbtn")).toBeNull();

  api.getPlay.mockResolvedValue({
    ...info, consent: { ...info.consent, en: "Before you start" }, en: { roleTitle: "Electrician", rooms: { "el-apprendista": "Apprentice" } },
  });
  await act(async () => root.render(<CandidateFlow key="inglese" token="t" />));
  expect(text()).toContain("Before you start");
  expect(text()).toContain("Apprentice");
  expect(document.title).toBe("SkillEscape");
  await act(async () => box.querySelector<HTMLButtonElement>(".gm-langbtn")!.click());
  expect(text()).toContain("Prima di iniziare");
  expect(text()).toContain("Apprendista");
  expect(document.documentElement.lang).toBe("it");
  // un'altra scheda cambia la lingua salvata: la partita aperta non si ricarica
  const calls = api.getPlay.mock.calls.length;
  localStorage.setItem("skillescape.lang", "en");
  await act(async () => root.render(<CandidateFlow key="inglese" token="t" />));
  expect(api.getPlay.mock.calls).toHaveLength(calls);
  expect(text()).toContain("Prima di iniziare");
});

it("invito scaduto: chi ha dato il consenso può chiedere la cancellazione, gli altri no", async () => {
  api.getPlay.mockRejectedValue(new ApiError(410, "invite_expired", "scaduto"));
  api.requests.mockResolvedValueOnce({ companyName: "Acme", requests: [] }).mockRejectedValueOnce(new ApiError(403, "consent_required", "no"));
  const labels = () => [...box.querySelectorAll("button")].map((b) => b.textContent);
  await act(async () => root.render(<CandidateFlow key="1" token="t" />));
  expect(text()).toContain("Invito scaduto");
  expect(labels()).toEqual(["Chiedi la cancellazione dei dati"]);
  await act(async () => root.render(<CandidateFlow key="2" token="t" />));
  expect(text()).toContain("Invito scaduto");
  expect(labels()).toEqual([]);
});
