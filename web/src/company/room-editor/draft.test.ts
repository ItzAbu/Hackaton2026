import { describe, expect, it } from "vitest";
import { addRow, countActivities, draftProblems, fieldLabel, losesAnswer, mergeProblems, placeOf, removeRow, setActivity, setEnvironment, setProp, swapRows, toKind } from "./draft";
import { DRAFT, EMPTY_DRAFT, ENVIRONMENTS } from "./example";
import { isRight, previewData } from "./preview";
import type { Activity } from "./types";

const [cantiere, archivio] = ["cantiere", "archivio"].map((id) => ENVIRONMENTS.find((e) => e.id === id)!);
const panel = DRAFT.items[0].activity as Extract<Activity, { options: string[] }>;

describe("ambiente e arredi", () => {
  it("cambiando arredo l'attività resta solo se è adatta, nello stesso posto dell'elenco", () => {
    const kept = setProp(DRAFT, cantiere, "sinistra-vicino", "electrical-panel"); // anche il quadro ha i fili
    expect(kept.items[1]).toEqual({ ...DRAFT.items[1], prop: "electrical-panel" });
    const lost = setProp(DRAFT, cantiere, "fondo-sinistra", "cabinet");
    expect(lost.items[2]).toEqual({ point: "fondo-sinistra", prop: "cabinet" });
    expect(setProp(DRAFT, cantiere, "fondo-sinistra", "").items.map((i) => i.point)).toEqual(["sinistra-fondo", "sinistra-vicino", "destra-fondo"]);
  });
  it("cambiando ambiente restano solo gli arredi che ci sono anche lì", () => {
    const d = setEnvironment(setProp(DRAFT, cantiere, "fondo-sinistra", "whiteboard"), archivio);
    expect(d.environment).toBe("archivio");
    expect(d.items).toEqual([{ ...DRAFT.items[2], prop: "whiteboard" }]);
  });
});

describe("righe e risposta giusta", () => {
  const at = (a: Activity) => ("correct" in a ? a.options[a.correct] : undefined);
  it("la voce giusta resta quella aggiungendo, togliendo e spostando", () => {
    expect(at(addRow(panel))).toBe("Q2 Prese bagno");
    expect(at(removeRow(panel, 0))).toBe("Q2 Prese bagno");
    expect(at(removeRow(panel, 3))).toBe("Q2 Prese bagno");
    expect(at(swapRows(panel, 1, 0))).toBe("Q2 Prese bagno");
    expect(at(swapRows(panel, 2, 1))).toBe("Q2 Prese bagno");
    expect(at(swapRows(panel, 3, 2))).toBe("Q2 Prese bagno");
  });
  it("togliendo la voce giusta va indicata di nuovo", () => {
    const a = removeRow(panel, 1);
    expect(a).toMatchObject({ correct: -1, options: ["Q1 Luci", "Q3 Prese cucina", "Q4 Caldaia"] });
    expect(draftProblems(setActivity(DRAFT, "sinistra-fondo", a)).map((p) => p.path)).toEqual(["items.0.activity.correct"]);
  });
});

it("costruisce da zero una bozza nel formato comune, senza campi in più", () => {
  let d = setEnvironment({ ...EMPTY_DRAFT, title: "Conti" }, archivio);
  d = setProp(d, archivio, "sinistra-fondo", "calculator-desk");
  d = setActivity(d, "sinistra-fondo", { ...toKind("ledger", toKind("calculator")), title: "Prima nota", prompt: "Registra ogni voce.", skill: "precisione" });
  expect(d).toEqual({
    title: "Conti", environment: "archivio", timeLimitMin: 10,
    items: [{ point: "sinistra-fondo", prop: "calculator-desk", activity: {
      kind: "ledger", title: "Prima nota", prompt: "Registra ogni voce.", skill: "precisione", level: 1, hints: [],
      pairs: [{ left: "", right: "" }, { left: "", right: "" }, { left: "", right: "" }] } }],
  });
  expect(draftProblems(d).map((p) => p.path)).toContain("items.0.activity.pairs.2.right");
  expect(draftProblems(DRAFT)).toEqual([]);
  expect(countActivities(setActivity(d, "sinistra-fondo", undefined))).toBe(0);
});

it("cambiando tipo si perde la risposta solo se la forma è diversa", () => {
  expect(losesAnswer(panel, "choice")).toBe(false);
  expect(toKind("choice", panel)).toEqual({ ...panel, kind: "choice" });
  expect(losesAnswer(panel, "multimeter")).toBe(true);
  expect(losesAnswer(toKind("panel"), "multimeter")).toBe(false);
});

it("i problemi del server valgono più di quelli di forma e portano al passo giusto", () => {
  const server = [{ path: "items", message: "Poche attività.", level: "warning" as const }, { path: "title", message: "Nome già usato.", level: "error" as const }];
  expect(mergeProblems(server, draftProblems(EMPTY_DRAFT)).map((p) => p.message)).toEqual(["Nome già usato.", "Scegli un ambiente.", "Aggiungi almeno un'attività.", "Poche attività."]);
  expect(placeOf("items.2.activity.steps.1", DRAFT)).toEqual({ step: 2, point: "fondo-sinistra" });
  expect(placeOf("items.3.prop", DRAFT)).toEqual({ step: 1, point: "destra-fondo" });
  expect(placeOf("title", DRAFT)).toEqual({ step: 0 });
});

it("l'anteprima mescola le voci e riconosce la risposta giusta", () => {
  const wiring = previewData(DRAFT.items[1].activity!);
  expect(wiring.type === "match" && wiring.data.right.map((r) => r.text)).toEqual(["N, neutro", "L, fase", "PE, terra"]);
  expect(isRight(DRAFT.items[1].activity!, { pairs: [["0", "0"], ["1", "1"], ["2", "2"]] })).toBe(true);
  expect(isRight(DRAFT.items[1].activity!, { pairs: [["0", "1"], ["1", "0"], ["2", "2"]] })).toBe(false);
  expect(isRight(DRAFT.items[2].activity!, { order: ["1", "0", "2"] })).toBe(false);
  const meter = { ...toKind("multimeter"), value: 0.3, tolerance: 0 } as Activity;
  expect(isRight(meter, { value: 0.1 + 0.2 })).toBe(true);
  expect(isRight(toKind("multimeter"), { value: 0 })).toBe(false);
  expect(JSON.parse(JSON.stringify(toKind("calculator")))).toMatchObject({ value: null, tolerance: 0 });
});

it("un problema dice di quale campo parla", () => {
  expect(fieldLabel("items.1.activity.pairs.2.right", DRAFT)).toBe("Morsetto giusto 3");
  expect(fieldLabel("items.0.activity.correct", DRAFT)).toBe("Voce giusta");
  expect(fieldLabel("items", DRAFT)).toBe("");
});
