import { expect, test } from "vitest";
import { settleInPool } from "./pool";

test("pochi alla volta, in ordine, e un errore non ferma gli altri", async () => {
  let open = 0, top = 0;
  const res = await settleInPool([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
    top = Math.max(top, ++open);
    await new Promise((r) => setTimeout(r, 2));
    open--;
    if (n === 2) throw new Error("no");
    return n;
  });
  expect(top).toBe(3);
  expect(res.map((r) => (r.status === "fulfilled" ? r.value : "x"))).toEqual([1, "x", 3, 4, 5, 6, 7]);
});
