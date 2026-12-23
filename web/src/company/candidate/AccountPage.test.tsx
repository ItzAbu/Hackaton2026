// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { AccountPage } from "./AccountPage";
import { candidateApi, type CompanyInfo } from "./api";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => vi.restoreAllMocks());

const account = { id: "1", name: "Anna", email: "anna@example.com", emailVerified: true, createdAt: "2026-12-01T10:00:00Z" };

async function page(info: CompanyInfo) {
  vi.spyOn(candidateApi, "company").mockResolvedValue(info);
  const box = document.createElement("div");
  const root = createRoot(box);
  await act(async () => root.render(<AccountPage account={account} />));
  const actions = [...box.querySelectorAll("a, button")].map((e) => e.textContent);
  await act(async () => root.unmount());
  return actions;
}

it("l'azione sull'azienda e l'eliminazione dell'account seguono lo stato dell'azienda", async () => {
  const company = { id: "c", name: "Acme", closed: false };
  const none = await page({ request: null, company: null });
  expect(none).toContain("Registra la tua azienda");
  expect(none).toContain("Elimina account");

  const open = await page({ request: null, company });
  expect(open).toContain("Apri l'area aziende");
  expect(open).not.toContain("Elimina account");

  const closed = await page({ request: null, company: { ...company, closed: true } });
  expect(closed).not.toContain("Apri l'area aziende");
  expect(closed).toContain("Elimina account");
});
