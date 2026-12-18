import { describe, expect, it } from "vitest";
import { isPadCode, parsePadMsg } from "./padProtocol";

describe("parsePadMsg", () => {
  it("accetta stick, btn, state, peer e ping validi", () => {
    expect(parsePadMsg('{"t":"stick","mx":0.5,"my":-0.25}')).toEqual({ t: "stick", mx: 0.5, my: -0.25 });
    expect(parsePadMsg('{"t":"btn","b":"use"}')).toEqual({ t: "btn", b: "use" });
    expect(parsePadMsg('{"t":"state","vr":true,"puzzle":false,"paused":true}')).toEqual({
      t: "state", vr: true, puzzle: false, paused: true,
    });
    expect(parsePadMsg('{"t":"peer","connected":true}')).toEqual({ t: "peer", connected: true });
    expect(parsePadMsg('{"t":"ping"}')).toEqual({ t: "ping" });
  });

  it("accetta anche un oggetto già parsato", () => {
    expect(parsePadMsg({ t: "btn", b: "pause" })).toEqual({ t: "btn", b: "pause" });
  });

  it("limita mx e my a ±1", () => {
    expect(parsePadMsg({ t: "stick", mx: 3, my: -7 })).toEqual({ t: "stick", mx: 1, my: -1 });
  });

  it("scarta stick con valori non numerici o non finiti", () => {
    expect(parsePadMsg({ t: "stick", mx: "1", my: 0 })).toBeNull();
    expect(parsePadMsg({ t: "stick", mx: 0 })).toBeNull();
    expect(parsePadMsg({ t: "stick", mx: null, my: 0 })).toBeNull();
  });

  it("scarta tipi sconosciuti", () => {
    expect(parsePadMsg('{"t":"hack","x":1}')).toBeNull();
    expect(parsePadMsg('{"x":1}')).toBeNull();
  });

  it("scarta JSON rotto e valori non oggetto", () => {
    expect(parsePadMsg('{"t":"stick"')).toBeNull();
    expect(parsePadMsg("null")).toBeNull();
    expect(parsePadMsg(42)).toBeNull();
    expect(parsePadMsg(undefined)).toBeNull();
  });

  it("scarta stringhe più lunghe di 256 caratteri", () => {
    const long = '{"t":"ping","pad":"' + "a".repeat(260) + '"}';
    expect(long.length).toBeGreaterThan(256);
    expect(parsePadMsg(long)).toBeNull();
  });

  it("scarta bottoni non previsti", () => {
    expect(parsePadMsg('{"t":"btn","b":"fire"}')).toBeNull();
    expect(parsePadMsg('{"t":"btn"}')).toBeNull();
  });

  it("scarta state e peer con campi di tipo sbagliato", () => {
    expect(parsePadMsg('{"t":"state","vr":"yes","puzzle":false,"paused":false}')).toBeNull();
    expect(parsePadMsg('{"t":"peer","connected":1}')).toBeNull();
  });
});

describe("isPadCode", () => {
  it("accetta solo esattamente 4 cifre", () => {
    expect(isPadCode("0042")).toBe(true);
    expect(isPadCode("1234")).toBe(true);
    expect(isPadCode("123")).toBe(false);
    expect(isPadCode("12345")).toBe(false);
    expect(isPadCode("12a4")).toBe(false);
    expect(isPadCode("")).toBe(false);
    expect(isPadCode(" 123")).toBe(false);
  });
});

describe("parsePadMsg: edit/text", () => {
  it("accetta edit e text validi", () => {
    expect(parsePadMsg(JSON.stringify({ t: "edit", line: 3, text: "x = 1" }))).toEqual({ t: "edit", line: 3, text: "x = 1" });
    expect(parsePadMsg({ t: "text", line: 0, text: "" })).toEqual({ t: "text", line: 0, text: "" });
  });
  it("scarta riga non valida o testo troppo lungo", () => {
    expect(parsePadMsg({ t: "text", line: -1, text: "a" })).toBeNull();
    expect(parsePadMsg({ t: "text", line: 1.5, text: "a" })).toBeNull();
    expect(parsePadMsg({ t: "edit", line: 1, text: 5 })).toBeNull();
    expect(parsePadMsg({ t: "text", line: 1, text: "a".repeat(201) })).toBeNull();
  });
});

describe("parsePadMsg: uscita dalla VR", () => {
  it("accetta il bottone exitVr e il messaggio bye", () => {
    expect(parsePadMsg({ t: "btn", b: "exitVr" })).toEqual({ t: "btn", b: "exitVr" });
    expect(parsePadMsg('{"t":"bye"}')).toEqual({ t: "bye" });
  });
});
