#!/usr/bin/env node
// Scenari a 3 anni di SkillEscape. Uso: node docs/ricerca/scenari.mjs
// Cambia IPOTESI, rilancia, poi riporta i numeri in business-plan.md e business-plan.json: lo script segnala quelli diversi.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const leggi = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const somma = (a) => a.reduce((x, y) => x + y, 0);
export const cagr = (da, a, anni) => ((a / da) ** (1 / anni) - 1) * 100;

// Prezzi annui senza IVA: letti dal listino, unica fonte.
const PREZZI = [...leggi("../../web/src/company/plans.ts").matchAll(/id: "(\w+)", name: "\w+", yearlyPriceEur: (\d+)/g)].map((m) => Number(m[2]));
assert.equal(PREZZI.length, 3, "listino non letto da plans.ts");

const ANNI = [2027, 2028, 2029];
export const IPOTESI = {
  personaAnno: Math.round(31441 * 1.35), // RAL media Indeed x oneri stimati
  servizioCliente: 40, // hosting, email, assistenza: euro l'anno per cliente
  incassoPerc: 0.022, // Stripe carte 1,5% + Billing 0,7%
  incassoFisso: 0.25,
  fissi: [15000, 18000, 22000], // cloud, legale, commercialista, assicurazione, strumenti
  unaTantum: [11240, 0, 0], // 10.000 conformità AI Act + 2 visori da 620
  quotaPrimoAnno: 0.5, // i nuovi clienti arrivano in media a metà anno
  scenari: {
    prudente: { nuovi: [10, 20, 35], abbandono: 0.35, mix: [0.75, 0.22, 0.03], acquisizione: 900, persone: [1, 1, 1.5] },
    base: { nuovi: [25, 60, 110], abbandono: 0.25, mix: [0.6, 0.32, 0.08], acquisizione: 600, persone: [1.5, 2, 3] },
    ottimista: { nuovi: [50, 130, 260], abbandono: 0.15, mix: [0.5, 0.38, 0.12], acquisizione: 450, persone: [2, 3, 5] },
  },
};

export function calcola(s, moltiplicatore = 1, h = IPOTESI) {
  assert.ok(Math.abs(somma(s.mix) - 1) < 1e-9, "il mix dei piani deve fare 100%");
  const ricavoMedio = somma(s.mix.map((q, i) => q * PREZZI[i])) * moltiplicatore;
  const margineCliente = ricavoMedio * (1 - h.incassoPerc) - h.incassoFisso - h.servizioCliente;
  let clienti = 0;
  const anni = ANNI.map((anno, i) => {
    const rimasti = Math.round(clienti * (1 - s.abbandono));
    const pesati = rimasti + s.nuovi[i] * h.quotaPrimoAnno;
    clienti = rimasti + s.nuovi[i];
    const ricavi = Math.round(pesati * ricavoMedio);
    const variabili = Math.round(pesati * (ricavoMedio - margineCliente));
    const acquisizione = s.nuovi[i] * s.acquisizione;
    const persone = Math.round(s.persone[i] * h.personaAnno);
    const altri = h.fissi[i] + h.unaTantum[i];
    const costi = variabili + acquisizione + persone + altri;
    return { anno, clienti, rimasti, nuovi: s.nuovi[i], ricavi, variabili, acquisizione, persone, altri, costi, risultato: ricavi - costi };
  });
  const cumulato = somma(anni.map((a) => a.risultato));
  let cassa = 0;
  const fabbisogno = -Math.min(0, ...anni.map((a) => (cassa += a.risultato)));
  // Pareggio a regime con i costi del terzo anno: ogni cliente perso va ricomprato.
  const fissi3 = anni[2].persone + anni[2].altri;
  const nettoCliente = margineCliente - s.abbandono * s.acquisizione;
  const pareggio = nettoCliente > 0 ? Math.ceil(fissi3 / nettoCliente) : null;
  // Pareggio minimo: una persona sola e i costi fissi del secondo anno.
  const pareggioMinimo = nettoCliente > 0 ? Math.ceil((h.personaAnno + h.fissi[1]) / nettoCliente) : null;

  // Controlli: i totali rifatti per un'altra strada.
  assert.equal(anni[2].clienti, somma(anni.map((a) => a.nuovi)) - (anni[0].clienti - anni[1].rimasti) - (anni[1].clienti - anni[2].rimasti));
  assert.equal(cumulato, somma(anni.map((a) => a.ricavi)) - somma(anni.map((a) => a.variabili + a.acquisizione + a.persone + a.altri)));
  if (pareggio) assert.ok(pareggio * nettoCliente >= fissi3 && (pareggio - 1) * nettoCliente < fissi3);
  return { ricavoMedio: Math.round(ricavoMedio), anni, cumulato, fabbisogno, pareggio, pareggioMinimo };
}

export const RISULTATI = Object.fromEntries(Object.entries(IPOTESI.scenari).map(([n, s]) => [n, calcola(s)]));
// Prova di sensibilità: scenario base, stessi clienti, listino raddoppiato.
export const PREZZO_DOPPIO = calcola(IPOTESI.scenari.base, 2);

// Mercato raggiungibile: imprese italiane con almeno 50 addetti (Istat 2022) per il ricavo medio base.
export const IMPRESE_50 = 24796 + 4343;
export const MERCATO = Math.round(IMPRESE_50 * RISULTATI.base.ricavoMedio);

// Crescite annue del documento aziendale, rifatte a conti: 3,77->5,3 | 92,4->122,2 | 36,46->112,32
const arrotonda = (n) => Math.round(n * 100) / 100;
export const CAGR = [cagr(3.77, 5.3, 4), cagr(92.4, 122.2, 4), cagr(36.46, 112.32, 5)].map(arrotonda);
assert.deepEqual(CAGR, [8.89, 7.24, 25.24]);

/** Numeri che devono comparire uguali nel JSON (per etichetta) e nel testo. */
export const DA_RIPORTARE = [
  ...Object.entries({ ...RISULTATI, "base con prezzi doppi": PREZZO_DOPPIO }).flatMap(([n, r]) => [
    [`Ricavo medio per cliente, ${n}`, r.ricavoMedio],
    ...r.anni.flatMap((a) => [
      [`Clienti a fine ${a.anno}, ${n}`, a.clienti],
      [`Ricavi ${a.anno}, ${n}`, a.ricavi],
      [`Costi ${a.anno}, ${n}`, a.costi],
      [`Risultato ${a.anno}, ${n}`, a.risultato],
    ]),
    [`Risultato dei 3 anni, ${n}`, r.cumulato],
    [`Denaro necessario, ${n}`, r.fabbisogno],
    [`Pareggio con i costi del 2029, ${n}`, r.pareggio],
    [`Pareggio minimo con una persona, ${n}`, r.pareggioMinimo],
  ]),
  ["Imprese italiane con almeno 50 addetti", IMPRESE_50],
  ["Mercato raggiungibile in Italia", MERCATO],
];

export const formato = (n) => new Intl.NumberFormat("it-IT", { useGrouping: "always", maximumFractionDigits: 2 }).format(n);

if (process.argv[1]?.endsWith("scenari.mjs")) {
  for (const [n, r] of Object.entries({ ...RISULTATI, "base con prezzi doppi": PREZZO_DOPPIO })) {
    console.log(`\n${n}: ricavo medio ${r.ricavoMedio}, 3 anni ${r.cumulato}, denaro necessario ${r.fabbisogno}, pareggio ${r.pareggio}, pareggio minimo ${r.pareggioMinimo}`);
    console.table(r.anni);
  }
  console.log(`Mercato raggiungibile: ${IMPRESE_50} imprese, ${MERCATO} euro l'anno. CAGR ricalcolati: ${CAGR.join(" | ")}`);
  if (existsSync(new URL("business-plan.json", import.meta.url))) {
    const cifre = new Map(JSON.parse(leggi("business-plan.json")).sections.flatMap((s) => s.figures).map((f) => [f.label, f.value]));
    const testo = leggi("business-plan.md");
    for (const [etichetta, valore] of DA_RIPORTARE) {
      assert.equal(cifre.get(etichetta), valore, `business-plan.json: ${etichetta}`);
      assert.ok(testo.includes(`| ${etichetta} | ${formato(valore)} |`), `business-plan.md: ${etichetta} = ${formato(valore)}`);
    }
    console.log(`Controlli superati: ${DA_RIPORTARE.length} numeri uguali in script, JSON e testo.`);
  }
}
