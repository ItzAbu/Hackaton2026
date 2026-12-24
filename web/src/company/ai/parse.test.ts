import { expect, it } from "vitest";
import { draftProblems } from "../room-editor/draft";
import { ENVIRONMENTS } from "../room-editor/example";
import { parseActivity, parseHints, parseRoom } from "./parse";
import { EXAMPLES } from "./prompt";

const choice = { kind: "choice", title: "La coda", prompt: "Ci sono tre persone in coda. Che cosa fai per prima cosa?", skill: "priorita", level: 2, hints: ["Pensa a chi aspetta."], options: ["Vado in cassa", "Finisco lo scaffale", "Vado in pausa"], correct: "Vado in cassa" };
const calc = { kind: "calculator", title: "Il resto", prompt: "Il conto è 18 euro e il cliente paga con 50. Quanto resto dai?", skill: "calcolo", level: 1, hints: [], value: 32, tolerance: 0, unit: "€" };
const room = (activities: object[], more = {}) => ({ title: "Un turno", environment: "ufficio", activities, ...more });
const parse = (answer: unknown) => parseRoom(typeof answer === "string" ? answer : JSON.stringify(answer), 1, { environments: ENVIRONMENTS, minutes: 10, level: 1 });
const first = (activity: object) => parse(room([activity]));

it("legge il JSON con testo intorno, blocchi di codice, ragionamento e virgole in più", () => {
  const json = JSON.stringify({ rooms: [room([choice, calc])] }, null, 1).replace("}\n ]", "},\n ]");
  const r = parse(`<think>provo {"rooms": []}</think>Ecco {le stanze}:\n\`\`\`json\n${json}\n\`\`\`\nSpero vada bene [ciao].`);
  expect(r).toMatchObject({ fixed: [], lost: [], draft: { title: "Un turno", environment: "ufficio", timeLimitMin: 10 } });
  expect(r.draft!.items.map((i) => i.activity!.kind)).toEqual(["choice", "calculator"]);
  expect(r.draft!.items[0].activity).toMatchObject({ correct: 0 });
  expect(draftProblems(r.draft!)).toEqual([]);
});

it("risposta troncata: tiene le parti intere e dice che cosa manca", () => {
  const whole = JSON.stringify(room([choice, calc]));
  const r = parse(whole.slice(0, whole.lastIndexOf('"Il resto"') + 20));
  expect(r.draft?.items).toHaveLength(1);
  expect(r.lost.join()).toMatch(/si è fermata prima/);
  expect(parse("Non posso.")).toMatchObject({ draft: null, lost: ["La risposta non è nel formato richiesto."] });
});

const examples = Object.fromEntries(EXAMPLES.map((e) => [e.kind, e]));
const meter = { ...calc, kind: "multimeter", check: "9 V", value: 9, unit: "volt" };

it("gli esempi delle istruzioni sono validi, senza niente da correggere", () => {
  const r = parse(room(EXAMPLES));
  expect(r).toMatchObject({ fixed: [], lost: [] });
  expect(draftProblems(r.draft!)).toEqual([]);
  expect(Object.values(r.checks!)).toHaveLength(EXAMPLES.length);
  expect(Object.values(r.checks!).some((c) => c.differs)).toBe(false);
});

it("in ogni ambiente ogni attività trova un punto suo, su un arredo che la accetta, nell'ordine scritto", () => {
  // La calcolatrice per ultima: i posti adatti non devono essere già presi da attività che stanno ovunque
  const six = [choice, examples.ledger, examples.procedure, choice, choice, calc];
  for (const env of ENVIRONMENTS) {
    const r = parse(room(six, { environment: env.id }));
    expect(r.lost).toEqual([]);
    expect(r.draft!.items.map((i) => i.activity!.kind)).toEqual(six.map((a) => a.kind));
    expect(new Set(r.draft!.items.map((i) => i.point)).size).toBe(6);
    for (const i of r.draft!.items) expect(env.points.find((p) => p.id === i.point)!.props.find((p) => p.type === i.prop)!.kinds).toContain(i.activity!.kind);
  }
});

it("ambiente inesistente: se ne sceglie uno adatto; tipo senza arredo: diventa quello con la stessa risposta", () => {
  const r = parse(room([meter], { environment: "Ristorante" }));
  expect(r.draft).toMatchObject({ environment: "cantiere", items: [{ activity: { kind: "multimeter", value: 9, unit: "V" } }] });
  expect(r.fixed.join()).toMatch(/Ambiente cambiato/);
  const office = first(meter);
  expect(office.draft!.items[0].activity).toMatchObject({ kind: "calculator", value: 9 });
  expect(office.fixed.join()).toMatch(/tipo cambiato in "Calcolatrice"/);
});

it("spiegazione: resta fuori dalla bozza, e nei calcoli si segnala se il risultato non torna", () => {
  const differs = (check: string, more = {}) => Object.values(first({ ...calc, check, ...more }).checks!)[0]?.differs;
  for (const ok of ["50 - 18 = 32", "Il resto è 50 − 18 = 32 €.", "Dai 32 euro di resto."]) expect(differs(ok)).toBe(false);
  for (const no of ["50 - 18 = 31", "50 - 32 = 18", "Si fa la differenza.", "50 - 18 = tanto"]) expect(differs(no)).toBe(true);
  expect(differs("100 / 3 = 33,33", { value: 33.3, tolerance: 0.1 })).toBe(false);
  expect(differs("1.000 + 300 = 1.300,50", { value: 1300.5 })).toBe(false);
  const r = first({ ...choice, check: `<b>Chi aspetta</b> viene prima. ${"a ".repeat(400)}` });
  const { text, differs: no } = Object.values(r.checks!)[0];
  expect([text.startsWith("Chi aspetta viene prima."), text.length <= 300, no]).toEqual([true, true, false]);
  expect(JSON.stringify(r.draft)).not.toContain("Chi aspetta viene");
  expect(first(calc).checks).toEqual({});
});

it("indice della risposta fuori elenco o ambiguo: l'attività si scarta e si dice perché", () => {
  expect(first({ ...choice, correct: 7 })).toMatchObject({ draft: null, lost: ['Attività 1, "La coda": la risposta giusta non è tra le voci.'] });
  expect(first({ ...choice, options: ["1", "2", "3"], correct: 2 }).draft).toBeNull();
  expect(first({ ...choice, correct: 2 }).draft!.items[0].activity).toMatchObject({ correct: 2 });
});

it("elenchi troppo lunghi o con doppioni: resta sempre la risposta giusta", () => {
  const options = ["a", "b", "A", "c", "d", "e", "f", "g"];
  expect(first({ ...choice, options, correct: "g" }).draft!.items[0].activity).toMatchObject({ options: ["a", "b", "c", "d", "e", "g"], correct: 5 });
  expect(first({ ...choice, options, correct: "a" }).draft!.items[0].activity).toMatchObject({ options: ["a", "b", "c", "d", "e", "f"], correct: 0 });
});

it("HTML e simboli vietati: resta solo testo", () => {
  const a = first({ ...choice, title: "<b>La coda</b>", prompt: 'Leggi<br>bene:<script>alert(2)</script> <img src=x onerror="alert(1)"> se 3 < 5 e\u200b poi\nscegli.' }).draft!.items[0].activity!;
  expect([a.title, a.prompt]).toEqual(["La coda", "Leggi bene: se 3 ‹ 5 e poi scegli."]);
});

it("impianti, testi troppo lunghi e passaggi doppi non passano; i numeri scritti all'italiana sì", () => {
  expect(first({ ...choice, kind: "network" }).draft).toBeNull();
  expect(first({ ...choice, prompt: "a ".repeat(200) }).draft).toBeNull();
  expect(first({ ...choice, kind: "procedure", steps: ["Apri", "Pulisci", "apri"] }).draft).toBeNull();
  expect(first({ ...calc, value: "27,50 €" }).draft!.items[0].activity).toMatchObject({ value: 27.5 });
  expect(first({ ...calc, value: "3/4" }).draft).toBeNull();
});

it("una sola attività: stesso tipo dell'originale; aiuti dal loro JSON", () => {
  const from = first(choice).draft!.items[0].activity!;
  expect(parseActivity(`Ecco:\n${JSON.stringify({ ...choice, kind: "calculator", title: "Nuova" })}`, from)).toMatchObject({ activity: { kind: "choice", title: "Nuova" } });
  expect(parseActivity("non lo so", from)).toBe("la risposta non è nel formato richiesto");
  expect(parseHints('```\n{"hints": ["Uno", "uno", "Due", "Tre"]}```')).toEqual(["Uno", "Due"]);
});

it("risposta impazzita: si scarta senza bloccare la pagina", () => {
  const start = performance.now();
  expect(parse("[".repeat(100_000) + "]".repeat(100_000)).draft).toBeNull();
  first({ ...choice, prompt: "<script".repeat(28_000) });
  expect(performance.now() - start).toBeLessThan(1_500);
});
