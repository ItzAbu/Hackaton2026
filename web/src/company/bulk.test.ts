import { expect, test } from "vitest";
import { parseBulk, waitMs } from "./invite";

test("righe da testo o da foglio di calcolo, errori e doppioni riga per riga", () => {
  const rows = parseBulk("Nome\tEmail\nAnna Rossi\tAnna@x.it\nRossi, Luca; luca@x.it\n\nsenza email\n@solo.it\nAnna Due, anna@x.it\nMia, mia@x.it", new Set(["mia@x.it"]));
  expect(rows.map((r) => [r.line, r.name, r.email, r.error])).toEqual([
    [2, "Anna Rossi", "anna@x.it", undefined],
    [3, "Rossi Luca", "luca@x.it", undefined],
    [5, "", "senza email", "email non valida"],
    [6, "", "@solo.it", "email non valida"],
    [7, "Anna Due", "anna@x.it", "doppione della riga 2"],
    [8, "Mia", "mia@x.it", "già invitato a questo gioco"],
  ]);
});

test("al più 30 inviti in un minuto", () => {
  const sent = Array.from({ length: 30 }, (_, i) => 1000 + i);
  expect(waitMs(sent.slice(1), 2000)).toBe(0);
  expect(waitMs(sent, 2000)).toBe(59_000);
  expect(waitMs(sent, 61_000)).toBe(0);
  expect(waitMs([...sent, 61_000], 61_000)).toBe(1);
});
