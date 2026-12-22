// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DRAFT, ENVIRONMENTS } from "./room-editor/example";
import type { RoomDraft } from "./room-editor/types";
import { RoomEditorPage } from "./RoomEditorPage";
import { navigate, usePathname } from "./router";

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
    const [status, data] = path === "room-environments" ? [200, { environments: ENVIRONMENTS }] : reply(init.method!, path, body);
    if (status === 0) throw new TypeError("rete");
    return new Response(JSON.stringify(data), { status });
  });
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const tokenOf = (sub: string) => `h.${btoa(JSON.stringify({ sub, role: "company" }))}.f`;

it("nuova stanza: un errore di rete non perde la bozza, poi il primo salvataggio cambia solo l'indirizzo", async () => {
  let online = false;
  reply = (method, path, body) => (path === "custom-rooms/check" ? [200, { problems: [] }] : online && method === "POST" ? [201, detail("az-1", body!.draft!)] : [0, null]);
  await open("/company/rooms/new");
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
  await type("re-title", "Stanza riservata");
  localStorage.removeItem("companyToken");
  await act(async () => { navigate("/login"); });
  await act(async () => root.unmount());
  const reopen = async (company: string) => {
    localStorage.setItem("companyToken", tokenOf(company));
    root = createRoot(box);
    await open("/company/rooms/new");
    return (document.getElementById("re-title") as HTMLTextAreaElement).value;
  };
  expect(await reopen("az-due")).toBe("");
  await act(async () => root.unmount());
  expect(await reopen("az-uno")).toBe("Stanza riservata");
});
