import { expect, it } from "vitest";
import { draftProblems } from "../room-editor/draft";
import { ENVIRONMENTS } from "../room-editor/example";
import { parseActivity, parseHints, parseRooms } from "./parse";

const choice = { point: "fondo-destra", prop: "desk", kind: "choice", title: "La coda", prompt: "Ci sono tre persone in coda. Che cosa fai per prima cosa?", skill: "priorita", level: 2, hints: ["Pensa a chi aspetta."], options: ["Vado in cassa", "Finisco lo scaffale", "Vado in pausa"], correct: "Vado in cassa" };
const calc = { point: "sinistra-fondo", prop: "calculator-desk", kind: "calculator", title: "Il resto", prompt: "Il conto è 18 euro e il cliente paga con 50. Quanto resto dai?", skill: "calcolo", level: 1, hints: [], value: 32, tolerance: 0, unit: "€" };
const room = (activities: object[], more = {}) => ({ n: 1, title: "Un turno", environment: "ufficio", activities, ...more });
const parse = (rooms: unknown, wanted = [1]) => parseRooms(typeof rooms === "string" ? rooms : JSON.stringify({ rooms }), wanted, { environments: ENVIRONMENTS, minutes: 10, level: 1 });
const first = (activity: object) => parse([room([activity])])[0];

it("legge il JSON con testo intorno, blocchi di codice, ragionamento e virgole in più", () => {
  const json = JSON.stringify({ rooms: [room([choice, calc])] }, null, 1).replace("}\n ]", "},\n ]");
  const [r] = parse(`<think>provo {"rooms": []}</think>Ecco {le stanze}:\n\`\`\`json\n${json}\n\`\`\`\nSpero vada bene [ciao].`);
  expect(r).toMatchObject({ fixed: [], lost: [], draft: { title: "Un turno", environment: "ufficio", timeLimitMin: 10 } });
  expect(r.draft!.items.map((i) => [i.point, i.prop, i.activity!.kind])).toEqual([["fondo-destra", "desk", "choice"], ["sinistra-fondo", "calculator-desk", "calculator"]]);
  expect(r.draft!.items[0].activity).toMatchObject({ correct: 0 });
  expect(draftProblems(r.draft!)).toEqual([]);
});

it("risposta troncata: tiene le parti intere e dice che cosa manca", () => {
  const whole = JSON.stringify({ rooms: [room([choice, calc]), room([choice, calc], { n: 2 })] });
  const rooms = parse(whole.slice(0, whole.lastIndexOf('"Il resto"') + 20), [1, 2, 3]);
  expect(rooms.map((r) => r.draft?.items.length)).toEqual([2, 1, undefined]);
  expect(rooms[0].lost).toEqual([]);
  expect(rooms[1].lost.join()).toMatch(/si è fermata prima/);
  expect(rooms[2].lost).toEqual(["La stanza manca nella risposta."]);
});

it("posto, arredo e ambiente inesistenti: trova un posto libero adatto", () => {
  const [r] = parse([room([{ ...choice, point: "soffitto" }, { ...choice, title: "Altra" }, calc], { environment: "Ristorante" })]);
  const env = ENVIRONMENTS.find((e) => e.id === r.draft!.environment)!;
  expect(new Set(r.draft!.items.map((i) => i.point)).size).toBe(3);
  for (const i of r.draft!.items) expect(env.points.find((p) => p.id === i.point)!.props.find((p) => p.type === i.prop)!.kinds).toContain(i.activity!.kind);
  expect(r.fixed.join()).toMatch(/Ambiente cambiato/);
});

it("attività incompatibile con l'arredo: si sposta, o cambia tipo se l'ambiente non ha l'arredo giusto", () => {
  expect(first({ ...calc, prop: "whiteboard", point: "destra-fondo" }).draft!.items[0].prop).not.toBe("whiteboard");
  const meter = first({ ...calc, kind: "multimeter", unit: "volt", prop: "workbench" });
  expect(meter.draft!.items[0].activity).toMatchObject({ kind: "calculator", value: 32 });
  expect(meter.fixed.join()).toMatch(/tipo cambiato in "Calcolatrice"/);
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
  expect(parseActivity(`Ecco:\n${JSON.stringify({ ...choice, kind: "calculator", title: "Nuova" })}`, from)).toMatchObject({ kind: "choice", title: "Nuova" });
  expect(parseActivity("non lo so", from)).toBe("la risposta non è nel formato richiesto");
  expect(parseHints('```\n{"hints": ["Uno", "uno", "Due", "Tre"]}```')).toEqual(["Uno", "Due"]);
});

it("risposta impazzita: si scarta senza bloccare la pagina", () => {
  const start = performance.now();
  expect(parse("[".repeat(100_000) + "]".repeat(100_000))[0].draft).toBeNull();
  first({ ...choice, prompt: "<script".repeat(28_000) });
  expect(performance.now() - start).toBeLessThan(1_500);
});
