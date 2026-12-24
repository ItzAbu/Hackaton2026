// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DRAFT, ENVIRONMENTS } from "./room-editor/example";
import type { RoomDraft } from "./room-editor/types";
import { RoomEditorPage } from "./RoomEditorPage";
import { RoomsPage } from "./RoomsPage";
import { navigate, usePathname } from "./router";

// l'anteprima vera carica il 3D: qui basta un pulsante che risponde alla prima attività
vi.mock("./room-preview/RoomPreview", () => ({
  RoomPreview: ({ checkAnswer, onClose }: { checkAnswer: (id: string, a: object) => Promise<unknown>; onClose: () => void }) => (
    <button type="button" onClick={() => void checkAnswer("p1", {}).then(onClose)}>Rispondi ed esci</button>
  ),
}));

let root: Root, box: HTMLElement;
let calls: { method: string; path: string; body?: { draft?: RoomDraft } }[];
let reply: (method: string, path: string, body?: { draft?: RoomDraft }) => [number, unknown];
const confirm = vi.fn(() => false);

const detail = (id: string, draft: RoomDraft, status = "draft", version = 1) => ({ id, rootId: "az-1", version, status, title: draft.title, draft, problems: [], publishedAt: null, createdAt: "" });
function Page() {
  const m = /rooms\/([^/]+)\/edit/.exec(usePathname());
  return <RoomEditorPage id={m?.[1]} />;
}
const text = () => box.textContent!;
const button = (t: string) => [...box.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent)!.includes(t)) as HTMLButtonElement;
const click = (el: Element) => act(async () => (el as HTMLElement).click());
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
async function type(id: string, value: string) {
  const el = document.getElementById(id) as HTMLTextAreaElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function open(path: string) {
  history.replaceState(null, "", path);
  await act(async () => root.render(<Page />));
  await wait(0);
}
const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path === path);

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  localStorage.setItem("companyToken", tokenOf("az-uno"));
  sessionStorage.clear();
  calls = [];
  confirm.mockReset().mockReturnValue(false);
  vi.stubGlobal("confirm", confirm);
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const path = url.replace("/api/company/", ""), body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method: init.method!, path, body });
    const [status, data] = path === "plan" ? [200, PLAN] : path === "room-environments" ? [200, { environments: ENVIRONMENTS }] : reply(init.method!, path, body);
    if (status === 0) throw new TypeError("rete");
    return new Response(JSON.stringify(data), { status });
  });
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const rooms = { used: 4, max: 5 };
const PLAN = { plan: "starter", planStatus: "active", resetsOn: "2027-01-01", usage: { invites: rooms, games: rooms, rooms, aiCreations: rooms } };
const tokenOf = (sub: string) => `h.${btoa(JSON.stringify({ sub, role: "company" }))}.f`;

it("nuova stanza: un errore di rete non perde la bozza, poi il primo salvataggio cambia solo l'indirizzo", async () => {
  let online = false;
  reply = (method, path, body) => (path === "custom-rooms/check" ? [200, { problems: [] }] : online && method === "POST" ? [201, detail("az-1", body!.draft!)] : [0, null]);
  await open("/company/rooms/new");
  expect(text()).toContain("Stanze scritte dall'azienda: 4 su 5.");
  await click(button("Stanza vuota"));
  await type("re-title", "Prova");
  await click(button("2 Arredi"));
  await click(button("Salva bozza"));
  expect(text()).toContain("Server non raggiungibile");
  online = true;
  await click(button("Salva bozza"));
  expect(location.pathname).toBe("/company/rooms/az-1/edit");
  expect(text()).toContain("Bozza salvata.");
  expect(text()).toContain("Che cosa c'è nella stanza?"); // stesso passo, niente ricarica
  expect(sent("GET", "custom-rooms/az-1")).toHaveLength(0);
  expect(confirm).not.toHaveBeenCalled();
});

it("si controlla dopo una pausa e una risposta tardiva non vale per la bozza nuova", async () => {
  reply = (_m, path) => (path === "custom-rooms/check" ? [200, { problems: [{ path: "title", message: "Vecchio problema.", level: "error" }] }] : [200, detail("az-1", DRAFT)]);
  await open("/company/rooms/az-1/edit");
  await click(button("4 Controlli"));
  expect(text()).toContain("Controllo in corso");
  expect(button("Prova la stanza").disabled).toBe(true);
  await wait(800);
  expect(text()).toContain("ecchio problema");
  await click(button("1 Ambiente"));
  await type("re-title", "Nome nuovo");
  await click(button("4 Controlli"));
  expect(text()).not.toContain("ecchio problema");
  await wait(300);
  expect(sent("POST", "custom-rooms/check")).toHaveLength(1);
  await wait(500);
  expect(sent("POST", "custom-rooms/check").at(-1)!.body!.draft!.title).toBe("Nome nuovo");
});

it("modifica di una stanza pubblicata: salva la versione nuova, la pubblica con la conferma e cambia indirizzo", async () => {
  reply = (method, path, body) =>
    path === "custom-rooms/check" ? [200, { problems: [] }]
    : method === "PUT" ? [200, detail("az-2", body!.draft!, "draft", 2)]
    : path === "custom-rooms/az-2/publish" ? [200, detail("az-2", DRAFT, "published", 2)]
    : [200, detail("az-1", DRAFT, "published")];
  await open("/company/rooms/az-1/edit");
  expect(button("Salva bozza").disabled).toBe(true);
  await type("re-title", "Nome nuovo");
  await click(button("4 Controlli"));
  await wait(800);
  await click(box.querySelector('input[type="checkbox"]')!);
  await click(button("Pubblica stanza"));
  expect(sent("PUT", "custom-rooms/az-1")[0]!.body!.draft!.title).toBe("Nome nuovo");
  expect(sent("POST", "custom-rooms/az-2/publish")[0]!.body).toEqual({ confirmed: true });
  expect(location.pathname).toBe("/company/rooms/az-2/edit");
  expect(text()).toContain("Stanza pubblicata.");
});

it("409: la bozza resta e si può aprire la versione più recente", async () => {
  reply = (method, path) =>
    path === "custom-rooms/check" ? [200, { problems: [] }]
    : method === "PUT" ? [409, { error: "conflict", message: "C'è già una bozza più recente." }]
    : path === "custom-rooms" ? [200, { rooms: [{ ...detail("az-3", DRAFT), published: null }] }]
    : [200, detail(path.split("/")[1]!, DRAFT, "published")];
  await open("/company/rooms/az-1/edit");
  await type("re-title", "Nome nuovo");
  await click(button("Salva bozza"));
  expect(text()).toContain("già una bozza più recente");
  await click(button("Apri la versione più recente"));
  expect(confirm).toHaveBeenCalledOnce(); // rifiutata: si resta
  expect((document.getElementById("re-title") as HTMLTextAreaElement).value).toBe("Nome nuovo");
  confirm.mockReturnValue(true);
  await click(button("Apri la versione più recente"));
  await wait(0);
  expect(location.pathname).toBe("/company/rooms/az-3/edit");
  expect((document.getElementById("re-title") as HTMLTextAreaElement).value).toBe(DRAFT.title);
});

it("accesso scaduto: la bozza torna dopo il nuovo accesso", async () => {
  reply = () => [200, detail("az-1", DRAFT)];
  await open("/company/rooms/az-1/edit");
  await type("re-title", "Nome nuovo");
  localStorage.removeItem("companyToken");
  await act(async () => { navigate("/login"); });
  expect(confirm).not.toHaveBeenCalled();
  await act(async () => root.unmount());
  localStorage.setItem("companyToken", tokenOf("az-uno"));
  root = createRoot(box);
  await open("/company/rooms/az-1/edit");
  expect((document.getElementById("re-title") as HTMLTextAreaElement).value).toBe("Nome nuovo");
  expect(text()).toContain("Abbiamo recuperato");
});

it("accesso scaduto: un'altra azienda nella stessa scheda non vede la bozza", async () => {
  reply = () => [200, detail("az-1", DRAFT)];
  await open("/company/rooms/new");
  await click(button("Stanza vuota"));
  await type("re-title", "Stanza riservata");
  localStorage.removeItem("companyToken");
  await act(async () => { navigate("/login"); });
  await act(async () => root.unmount());
  const reopen = async (company: string) => {
    localStorage.setItem("companyToken", tokenOf(company));
    root = createRoot(box);
    await open("/company/rooms/new");
    // con una bozza recuperata non si sceglie più da dove partire
    if (button("Stanza vuota")) await click(button("Stanza vuota"));
    return (document.getElementById("re-title") as HTMLTextAreaElement).value;
  };
  expect(await reopen("az-due")).toBe("");
  await act(async () => root.unmount());
  expect(await reopen("az-uno")).toBe("Stanza riservata");
});

it("da un modello: la bozza è copiata, si annulla con Ctrl+Z e il collaudo conta le attività risolte", async () => {
  reply = (_m, path) =>
    path === "room-templates" ? [200, { templates: [{ id: "m", name: "Modello di prova", description: "d", trade: "t", draft: DRAFT }] }]
    : path === "custom-rooms/check" ? [200, { problems: [] }]
    : [404, { message: "no" }];
  await open("/company/rooms/new");
  await click(button("Usa questo modello"));
  const title = () => (document.getElementById("re-title") as HTMLTextAreaElement).value;
  expect(title()).toBe(DRAFT.title);
  expect(button("Annulla").getAttribute("aria-disabled")).toBe("true");
  await type("re-title", "Nome");
  await type("re-title", "Nome nuovo");
  const key = (k: string, el: EventTarget) => act(async () => { el.dispatchEvent(new KeyboardEvent("keydown", { key: k, ctrlKey: true, bubbles: true })); });
  await key("z", document.getElementById("re-title")!); // nel campo ci pensa il browser
  expect(title()).toBe("Nome nuovo");
  await key("z", document.body);
  expect(title()).toBe(DRAFT.title); // le battute erano un passo solo
  await key("y", document.body);
  expect(title()).toBe("Nome nuovo");
  await click(button("4 Controlli"));
  expect(text()).toContain("Questa versione non risulta provata.");
});

it("elenco: Duplica crea una stanza con la stessa bozza", async () => {
  reply = (method, path, body) =>
    path === "custom-rooms" && method === "GET" ? [200, { rooms: [{ ...detail("az-1", DRAFT), published: null }] }]
    : method === "POST" ? [201, detail("az-9", body!.draft!)]
    : [200, detail("az-1", DRAFT)];
  await act(async () => root.render(<RoomsPage />));
  await wait(0);
  await click(button("Duplica"));
  await wait(0);
  expect(sent("POST", "custom-rooms")[0]!.body!.draft).toEqual({ ...DRAFT, title: `Copia di ${DRAFT.title}` });
});

it("un'attività si copia da un'altra stanza e le righe si incollano", async () => {
  reply = (_m, path) =>
    path === "custom-rooms/check" ? [200, { problems: [] }]
    : path === "custom-rooms" ? [200, { rooms: [{ ...detail("az-7", DRAFT), rootId: "az-7", title: "Altra stanza", published: null }] }]
    : path === "custom-rooms/az-7" ? [200, detail("az-7", DRAFT)]
    : [200, detail("az-1", { ...DRAFT, items: [{ point: "sinistra-fondo", prop: "electrical-panel" }] })];
  await open("/company/rooms/az-1/edit");
  await click(button("3 Attività"));
  await click(box.querySelector(".re-more summary")!);
  await act(async () => { const d = box.querySelector<HTMLDetailsElement>(".re-more")!; d.open = true; d.dispatchEvent(new Event("toggle")); });
  await wait(0);
  const select = [...box.querySelectorAll("select")].find((s) => s.textContent!.includes("Altra stanza"))!;
  await act(async () => { select.value = "az-7"; select.dispatchEvent(new Event("change", { bubbles: true })); });
  await wait(0);
  await click(button("Copia qui"));
  expect((document.getElementById("re-items.0.activity.title") as HTMLTextAreaElement).value).toBe("Linea delle prese");
  const area = [...box.querySelectorAll("textarea")].find((t) => !t.id)!;
  area.id = "paste";
  await type("paste", "Q5 Box auto\nQ1 Luci");
  await click(button("Aggiungi 1 riga"));
  expect((document.getElementById("re-items.0.activity.options.4") as HTMLTextAreaElement).value).toBe("Q5 Box auto");
});

it("collaudo: conta le attività risolte nell'anteprima e non vale più se la bozza cambia", async () => {
  reply = (_m, path) =>
    path === "custom-rooms/check" ? [200, { problems: [] }]
    : path === "custom-rooms/preview" ? [200, { puzzles: [{ id: "p1" }, { id: "p2" }] }]
    : path === "custom-rooms/preview/answer" ? [200, { correct: true }]
    : [200, detail("az-1", DRAFT)];
  await open("/company/rooms/az-1/edit");
  await click(button("4 Controlli"));
  await wait(800);
  await click(button("Prova la stanza"));
  await wait(0);
  await click(button("Rispondi ed esci"));
  await wait(0);
  expect(text()).toContain("Attività risolte: 1 di 2");
  expect(text()).not.toContain("non risulta provata");
  await click(button("1 Ambiente"));
  await type("re-title", "Nome nuovo");
  await click(button("4 Controlli"));
  expect(text()).toContain("La stanza è cambiata dopo l'ultima prova.");
});
