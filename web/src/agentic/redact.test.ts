import { describe, expect, it } from "vitest";
import { redact } from "./redact";

describe("redact", () => {
  it.each(["mario.rossi@example.com", "HR+lavoro@azienda.co.uk", "josé@esempio.it"])("toglie l'email %s", (email) => {
    expect(redact(`Scrivi a ${email}.`)).toEqual({ text: "Scrivi a [email].", emails: 1, phones: 0 });
  });

  it.each([
    "3331234567", "333 1234567", "333 123 4567", "333-123-4567", "347.12.34.567", "+39 333 1234567", "+393331234567",
    "0039 333 1234567", "06 12345678", "02-1234567", "0571 123456", "02 345 6789", "+39 06 1234 5678",
    "+44 20 7946 0958", "+1-202-555-0143", "+49 (0)30 1234567", "(555) 123-4567", "555-123-4567", "+33 1 23 45 67 89",
  ])("toglie il telefono %s", (phone) => {
    expect(redact(`Tel. ${phone}, grazie`)).toEqual({ text: "Tel. [phone], grazie", emails: 0, phones: 1 });
  });

  it.each([
    "30-40.000 euro", "30.000 - 40.000 €", "30000-40000", "35000 45000", "RAL 28.000/32.000", "330.000.000 euro", "+ 1.500.000 €",
    "8:30-17:30", "08.30-17.30", "8.30 - 12.30", "2027", "2026-2027", "11/01/2027", "01/09/2026", "01-09-2026", "09.01.2027",
    "CAP 20121", "00184 Roma", "00184 - 00199", "P.IVA 01234567890", "01234567890", "Partita IVA: 0123456789",
    "Rif. 0612345678", "codice 3331234567", "REF2024-0012345", "D.Lgs. 81/08", "CEI 64-8", "ISO 9001:2015", "100 000 000",
  ])("non tocca %s", (text) => {
    expect(redact(`Annuncio: ${text}.`)).toEqual({ text: `Annuncio: ${text}.`, emails: 0, phones: 0 });
  });

  it("conta più contatti nello stesso testo", () => {
    expect(redact("a@b.it, c@d.it o 333 1234567")).toEqual({ text: "[email], [email] o [phone]", emails: 2, phones: 1 });
  });
});
