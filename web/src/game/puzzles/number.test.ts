import { describe, expect, it } from "vitest";
import { calcPress, CALC_START, type CalcState } from "./calculator";
import { parseNumber, plainNumber } from "./number";

describe("parseNumber", () => {
  it.each([
    ["0.5", 0.5], ["0,5", 0.5], [",5", 0.5], ["0.500", 0.5], ["1.5", 1.5], ["1,300", 1.3], ["42", 42], ["-1,0", -1], [" 230 ", 230], ["5,", 5],
    ["1.300", 1300], ["1.300,50", 1300.5], ["1,300.50", 1300.5], ["14.490", 14490], ["1.234.567,8", 1234567.8], ["-2.700", -2700], ["1 300 €", 1300],
    ["1300.505", 1300.505],
  ])("%s", (t, n) => expect(parseNumber(t)).toBe(n));
  it.each(["", "-", ",", "-,", "abc", "1.2.3", "1,2,3", "1.30,5", "12a"])("%j non è un numero", (t) => expect(parseNumber(t)).toBeNull());
  it("mostra il valore letto senza ambiguità", () => {
    expect(plainNumber(parseNumber("1.300")!)).toBe("1300");
    expect(plainNumber(parseNumber("1,300")!)).toBe("1,3");
  });
});

describe("calcolatrice", () => {
  const run = (keys: string) => [...keys].reduce<CalcState>((s, k) => calcPress(s, k), CALC_START);
  it("fa i conti in sequenza e stampa il rotolo", () => {
    const s = run("250×22÷100=");
    expect(s.text).toBe("55");
    expect(s.tape).toEqual(["250 ×", "22 ÷", "100 =", "55"]);
    expect(run("0,1+0,2=").text).toBe("0,3");
  });
  it("una divisione per zero non lascia un valore inviabile", () => expect(run("5÷0=").text).toBe(""));
  it("dopo un operatore si può cambiare idea, e dopo = si riparte", () => {
    expect(run("5+×3=").text).toBe("15");
    expect(run("5+3=7").text).toBe("7");
    expect(run("5+3=×2=").text).toBe("16");
  });
});
