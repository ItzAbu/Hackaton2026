// @vitest-environment jsdom
// Invito scaduto: stato visibile, filtro, pulsante "Rinnova" e link nuovo.
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { inviteExpired, listStatus } from "./format";
import { InviteCard } from "./InviteCard";
import { ListPage } from "./ListPage";
import { listTable } from "./listCsv";
import { OverviewPage, completionOf } from "./OverviewPage";
import type { CandidateListItem } from "./types";

const PAST = "2020-01-01T10:00:00Z";
const FUTURE = "2099-01-01T10:00:00Z";
const person = (id: string, more: Partial<CandidateListItem> = {}): CandidateListItem => ({
  id, name: id, email: `${id}@example.com`, status: "invited", createdAt: "2020-01-01T10:00:00Z", startedAt: null, finishedAt: null,
  durationSec: null, solvedCount: null, totalPuzzles: 5, score: null, inviteUrl: null, inviteExpiresAt: PAST, ...more,
});
const NEW_URL = "https://x/play/nuovo";
let root: Root, box: HTMLElement, posts: string[];

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  posts = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
    if (init?.method === "POST") {
      posts.push(url);
      return json({ id: "anna", name: "anna", email: "anna@example.com", status: "invited", inviteUrl: NEW_URL, expiresAt: FUTURE, roomsTotal: 5, timeSec: 3000 });
    }
    if (url === "/api/candidates") return json({ candidates: [person("anna"), person("bruno", { inviteUrl: "https://x/play/b", inviteExpiresAt: FUTURE })] });
    return new Response("{}", { status: 404 });
  });
  URL.createObjectURL = () => "blob:qr";
  URL.revokeObjectURL = () => {};
  history.replaceState(null, "", "/company/candidates");
  sessionStorage.clear();
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box);
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  vi.unstubAllGlobals();
});

const show = async (node: ReactNode) => {
  await act(async () => root.render(node));
  await act(async () => {});
};
const button = (label: string) => [...box.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === label);
const linkShown = () => [...box.querySelectorAll("input, textarea")].some((e) => (e as HTMLInputElement).value.includes(NEW_URL));
const click = async (el: Element) => {
  await act(async () => (el as HTMLElement).click());
  await act(async () => {});
};

it("scaduto: solo chi non ha iniziato, e non conta tra quelli in attesa", () => {
  expect(listStatus(person("a"))).toBe("invite_expired");
  expect(listStatus(person("a", { status: "consented" }))).toBe("invite_expired");
  expect(listStatus(person("a", { inviteExpiresAt: FUTURE }))).toBe("invited");
  expect(inviteExpired(person("a", { status: "finished" }))).toBe(false);
  expect(completionOf([person("a"), person("b", { inviteExpiresAt: FUTURE })]).counts).toMatchObject({ invited: 1, invite_expired: 1 });
  expect(listTable([person("a")]).rows[0]).toContain("invito scaduto");
});

it("elenco: stato, filtro, Rinnova e link nuovo da copiare", async () => {
  await show(<ListPage />);
  expect(box.querySelector(".co-badge-invite_expired")!.textContent).toBe("invito scaduto");
  expect(box.querySelector('option[value="invite_expired"]')).not.toBeNull();
  await click(button("Rinnova l'invito di anna")!);
  expect(posts).toEqual(["/api/candidates/anna/renew"]);
  expect(box.textContent).toContain("Invito rinnovato per anna");
  expect(linkShown()).toBe(true);
});

it("Inizio, da fare adesso: Rinnova toglie la voce e mostra il link nuovo", async () => {
  await show(<OverviewPage />);
  expect(box.textContent).toContain("scaduto senza giocare");
  await click(button("Rinnova l'invito di anna")!);
  expect(box.textContent).not.toContain("scaduto senza giocare");
  expect(linkShown()).toBe(true);
});

it("scheda dell'invito scaduto: Rinnova, poi il link nuovo", async () => {
  const onRenewed = vi.fn();
  await show(<InviteCard id="anna" name="anna" expiresAt={PAST} inviteUrl={null} onToast={() => {}} onRenewed={onRenewed} />);
  expect(box.textContent).toContain("Invito scaduto");
  await click(button("Rinnova l'invito di anna")!);
  expect(onRenewed).toHaveBeenCalledWith(expect.objectContaining({ inviteUrl: NEW_URL }));
  expect(linkShown()).toBe(true);
});

it("tornando sulla scheda l'elenco si rilegge, al massimo una volta al minuto", async () => {
  let reads = 0;
  const base = fetch;
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
    if (url === "/api/candidates") reads++;
    return base(url, init);
  });
  const now = vi.spyOn(Date, "now").mockReturnValue(1_000_000_000);
  const back = () => act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
  await show(<ListPage />);
  expect(reads).toBe(1);
  await back();
  expect(reads).toBe(1);
  now.mockReturnValue(1_000_061_000);
  await back();
  await back();
  expect(reads).toBe(2);
  now.mockRestore();
});
