// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { TEXTS } from "../publicTexts";
import { AuthPage } from "./AuthPage";

async function subtitle(url: string) {
  history.replaceState(null, "", url);
  const box = document.createElement("div");
  const root = createRoot(box);
  await act(async () => root.render(<AuthPage mode="login" />));
  const text = box.querySelector(".lp-sub")!.textContent;
  await act(async () => root.unmount());
  return text;
}

it("il sottotitolo dell'accesso segue il motivo della visita", async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  expect(await subtitle("/login?invito=1&lang=it")).toBe(TEXTS.it.auth.inviteSub);
  expect(await subtitle("/login?next=company&lang=it")).toBe(TEXTS.it.auth.companySub);
  expect(await subtitle("/login?lang=it")).toBe(TEXTS.it.auth.loginSub);
});
