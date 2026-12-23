// Stanze della demo pubblica (/demo): due per ruolo, con enigmi che NON compaiono in nessuna partita vera.
// Non riusare qui enigmi dei pool veri (lo controlla demo/demo.test.ts). Niente `pick`: si giocano tutti, in ordine.
import { H, choice, match, network, numeric, sequence } from "../build.js";
import { NETWORK_ENABLED } from "../network/enabled.js";
import { LANGUAGES, build, type Snippets } from "../role-dev/code.js";
import { ROLE_DEV_ROOMS } from "../role-dev/rooms.js";
import { ROLE_ELETTRICISTA_ROOMS } from "../role-elettricista/rooms.js";
import { ROLE_IDRAULICO_ROOMS } from "../role-idraulico/rooms.js";
import type { LanguageId, Puzzle, Room, Variant } from "../types.js";

// Programma minimo nei 15 linguaggi: cassa = 40, meno 15, per 2 -> 50
const DECL: Record<LanguageId, string> = {
  python: "cassa = 40", javascript: "let cassa = 40", typescript: "let cassa: number = 40", java: "int cassa = 40;",
  csharp: "int cassa = 40;", cpp: "int cassa = 40;", c: "int cassa = 40;", go: "cassa := 40", rust: "let mut cassa = 40;",
  php: "$cassa = 40;", kotlin: "var cassa = 40", swift: "var cassa = 40", ruby: "cassa = 40", dart: "var cassa = 40;", scala: "var cassa = 40",
};
const PRINT: Record<LanguageId, string> = {
  python: "print(cassa)", javascript: "console.log(cassa)", typescript: "console.log(cassa)", java: "System.out.println(cassa);",
  csharp: "Console.WriteLine(cassa);", cpp: "std::cout << cassa << std::endl;", c: 'printf("%d\\n", cassa);', go: "fmt.Println(cassa)",
  rust: 'println!("{}", cassa);', php: "echo $cassa;", kotlin: "println(cassa)", swift: "print(cassa)", ruby: "puts cassa",
  dart: "print(cassa);", scala: "println(cassa)",
};
const INCLUDE: Partial<Record<LanguageId, string>> = { cpp: "#include <iostream>", c: "#include <stdio.h>", go: 'import "fmt"' };
const SEMI: LanguageId[] = ["java", "csharp", "cpp", "c", "rust", "php", "dart"];

const CASSA = Object.fromEntries(
  LANGUAGES.map(({ id }) => {
    const name = id === "php" ? "$cassa" : "cassa";
    const end = SEMI.includes(id) ? ";" : "";
    return [id, { i: INCLUDE[id], b: [DECL[id], `${name} -= 15${end}`, `${name} *= 2${end}`, PRINT[id]].join("\n") }];
  }),
) as Snippets;

function codeNumeric(h: Parameters<typeof numeric>[0], value: number, snippets: Snippets): Puzzle {
  const solution = { value, tolerance: 0 };
  const variants = Object.fromEntries(
    LANGUAGES.map(({ id }) => [id, { data: { code: build(id, snippets[id]), language: id }, solution }]),
  ) as unknown as Record<LanguageId, Variant>;
  return { ...numeric(h, value), data: variants.python.data, variants };
}

const stagista: Puzzle[] = [
  codeNumeric(H("demo-st-1", 1, "lettura-codice", "La cassa di prova", "Il programma aggiorna la cassa due volte. Che numero stampa?", "Prima si toglie, poi si moltiplica.", "40 - 15 = 25."), 50, CASSA),
  match(H("demo-st-2", 1, "lettura-codice", "I file di un sito", "Collega ogni estensione a ciò che di solito contiene.", "Uno riguarda l'aspetto grafico.", ".sql parla con la banca dati."),
    [[".html", "Struttura della pagina"], [".css", "Colori e impaginazione"], [".sql", "Interrogazioni alla banca dati"]]),
  choice(H("demo-st-3", 1, "logica", "Il semaforo dei test", "Ogni rilascio richiede tutti i test verdi. Oggi il rilascio è stato fatto rispettando la regola. Cosa si può dire con certezza?", "La regola non ammette eccezioni.", "Se c'è stato il rilascio, la condizione era soddisfatta."),
    ["I test erano tutti verdi", "Almeno un test era rosso", "Non c'erano test"], 0),
];

const junior: Puzzle[] = [
  sequence(H("demo-jd-1", 2, "debug", "La prima pagina online", "Metti in ordine i passi per pubblicare una pagina.", "Non si carica ciò che non si è provato.", "L'ultimo controllo si fa sull'indirizzo pubblico."),
    ["Scrivi il file della pagina", "Aprilo sul tuo computer e controllalo", "Carica il file sul server", "Controlla l'indirizzo pubblico"]),
  choice(H("demo-jd-2", 2, "debug", "Accesso che non riesce", "Il login funziona con «anna@sito.it» ma fallisce con «Anna@Sito.it». Qual è la causa più probabile?", "Guarda cosa cambia tra i due testi.", "Maiuscole e minuscole."),
    ["Il confronto distingue maiuscole e minuscole", "La password è troppo lunga", "Il server è spento"], 0),
  numeric(H("demo-jd-3", 2, "logica", "Richieste in arrivo", "Un server completa 5 richieste al secondo, sempre allo stesso ritmo. Quante ne completa in 2 minuti?", "Prima trasforma i minuti in secondi.", "120 secondi per 5."), 600),
];

const apprendista: Puzzle[] = [
  numeric(H("demo-el-1", 1, "circuiti", "Due pile in fila", "Due pile da 1,5 V sono collegate in serie. Quanti volt legge il multimetro ai due estremi?", "In serie le tensioni si sommano.", "1,5 + 1,5."), 3, "V", "multimeter"),
  choice(H("demo-el-2", 1, "sicurezza", "La prolunga rovinata", "Trovi in cantiere una prolunga con la guaina tagliata. Che cosa fai?", "Un cavo scoperto non si usa.", "Va tolta dal servizio e segnalata."),
    ["La tolgo dal servizio e lo segnalo", "La uso stando attento", "La copro con un pezzo di cartone"], 0),
  choice(H("demo-el-3", 1, "logica", "La spia spenta", "Se la spia è accesa, sulla linea c'è tensione. La spia è spenta. Cosa si può dire con certezza?", "La spia potrebbe anche essere guasta.", "La regola parla solo del caso in cui è accesa."),
    ["Non si può sapere se c'è tensione", "Sulla linea non c'è tensione", "Sulla linea c'è sicuramente tensione"], 0),
  // demo-el-7: fase quadro → interruttore → lampada; neutro e terra diretti dal quadro alla lampada.
  ...(NETWORK_ENABLED ? [network(H("demo-el-7", 1, "circuiti", "La luce del ripostiglio", "Collega la lampada del ripostiglio: l'interruttore la accende e la spegne interrompendo la fase. Usa il blu per il neutro e il giallo-verde per la terra.", "Il filo marrone va dal quadro all'interruttore, poi dall'interruttore alla lampada.", "Blu e giallo-verde vanno dritti dal quadro alla lampada."), "electric",
    { q: ["quadro", 1], i: ["interruttore", 6], l: ["lampada", 3] },
    [["q.L", "i.1", "marrone"], ["i.2", "l.L", "marrone"], ["q.N", "l.N", "blu"], ["q.PE", "l.PE", "giallo-verde"]],
    ["marrone", "blu", "giallo-verde"])] : []),
];

const aiuto: Puzzle[] = [
  match(H("demo-el-4", 2, "circuiti", "Il campanello di casa", "Collega ogni componente del campanello a ciò che fa.", "Il pulsante torna su da solo.", "Il trasformatore lavora sulla tensione."),
    [["Pulsante", "Chiude il circuito solo finché è premuto"], ["Trasformatore", "Abbassa la tensione di rete"], ["Suoneria", "Produce il suono"]], "wiring"),
  numeric(H("demo-el-5", 2, "calcolo", "Il faro da lavoro", "Un faro da 460 W è collegato a 230 V. Quanta corrente legge il multimetro?", "I = P / V.", "460 diviso 230."), 2, "A", "multimeter"),
  numeric(H("demo-el-6", 2, "calcolo", "Le luci del deposito", "Tre lampade LED da 10 W restano accese 5 ore. Quanti wattora consumano in tutto?", "Prima somma le potenze.", "30 W per 5 ore."), 150, "Wh"),
];

const idraulicoApprendista: Puzzle[] = [
  // demo-id-1: 130 + 90 = 220 cm.
  numeric(H("demo-id-1", 1, "calcolo", "Due pezzi di tubo", "Per un lavoro servono un pezzo di tubo da 130 cm e uno da 90 cm. Quanti centimetri di tubo usi in tutto?", "I due pezzi si mettono uno dopo l'altro.", "Somma le due lunghezze."), 220, "cm", "calculator"),
  choice(H("demo-id-2", 1, "sicurezza", "Acqua sul pavimento", "Il flessibile sotto il lavello si è rotto e l'acqua continua a uscire. Che cosa fai per prima cosa?", "Finché l'acqua esce, il resto è inutile.", "Da dove si ferma l'acqua di quel tratto?"),
    ["Chiudo la valvola dell'acqua", "Asciugo bene il pavimento con gli stracci", "Vado a comprare un flessibile"], 0),
  choice(H("demo-id-3", 1, "logica", "Il rubinetto consegnato", "Regola della ditta: ogni rubinetto nuovo si prova prima della consegna. Oggi è stato consegnato un rubinetto nuovo, rispettando la regola. Che cosa è certo?", "La regola vale per tutti i rubinetti nuovi.", "La regola parla di ciò che si fa prima, non di ciò che succederà dopo."),
    ["È stato provato prima della consegna", "Non avrà mai bisogno di riparazioni", "Verrà provato domani"], 0),
  // demo-id-7: arrivo → valvola → WC.
  ...(NETWORK_ENABLED ? [network(H("demo-id-7", 1, "impianti", "L'acqua al WC", "Porta l'acqua fredda dall'arrivo al WC con il tubo blu. In mezzo c'è il suo rubinetto, che serve a chiudere l'acqua. Lo scarico oggi non si collega.", "L'acqua incontra prima il rubinetto, poi il WC.", "Servono due tubi blu."), "water",
    { a: ["arrivo", 4], v: ["valvola", 5, "Rubinetto del WC"], w: ["wc", 2] },
    [["a.out", "v.1", "fredda"], ["v.2", "w.fredda", "fredda"]],
    ["fredda", "calda", "scarico-40"])] : []),
];

const idraulicoAiuto: Puzzle[] = [
  match(H("demo-id-4", 2, "impianti", "Sotto il lavabo", "Collega ogni pezzo a ciò che fa.", "La piletta sta proprio nel buco del lavabo.", "Nel sifone resta sempre un po' d'acqua."),
    [["Piletta", "Raccoglie l'acqua dal fondo del lavabo"], ["Sifone", "Ferma gli odori della fogna"], ["Valvola di arresto", "Chiude l'acqua solo a quel lavabo"]]),
  // demo-id-5: 135 / 9 = 15 minuti.
  numeric(H("demo-id-5", 2, "calcolo", "Riempire la vasca", "Un rubinetto dà 9 litri al minuto, sempre allo stesso ritmo. Quanti minuti servono per mettere 135 litri in una vasca vuota?", "Quante volte ci stanno 9 litri nel totale?", "Dividi i litri della vasca per quelli di un minuto."), 15, "minuti", "calculator"),
  sequence(H("demo-id-6", 2, "impianti", "Pulire il sifone", "Il lavabo si svuota piano perché il sifone è sporco. Metti in ordine i passi.", "Nel sifone c'è acqua: appena lo apri, esce.", "La prova con l'acqua si fa alla fine."),
    ["Metti un secchio sotto il sifone", "Svita i dadi e togli il sifone", "Lava i pezzi e controlla le guarnizioni", "Rimonta il sifone", "Fai scorrere l'acqua e guarda se perde"], "procedure"),
];

/** Stanze demo: stessa scena e stesso tempo delle stanze vere di livello 1 e 2; `role` resta quello vero. */
const rooms = (game: string, real: Room[], pools: Puzzle[][]): Room[] =>
  pools.map((puzzles, i) => {
    const { pick: _pick, ...r } = real[i]!;
    // la parete di montaggio resta solo dove c'è un impianto da costruire
    const props = r.scene.props.filter((p) => p.type !== "install-wall" || puzzles.some((x) => x.type === "network"));
    return { ...r, scene: { ...r.scene, props }, id: `demo-${r.id}`, title: `${r.title} (prova)`, game, skills: [...new Set(puzzles.map((p) => p.skill))], puzzles };
  });

export const DEMO_DEV_ROOMS = rooms("demo-sviluppatore", ROLE_DEV_ROOMS, [stagista, junior]);
export const DEMO_ELETTRICISTA_ROOMS = rooms("demo-elettricista", ROLE_ELETTRICISTA_ROOMS, [apprendista, aiuto]);
export const DEMO_IDRAULICO_ROOMS = rooms("demo-idraulico", ROLE_IDRAULICO_ROOMS, [idraulicoApprendista, idraulicoAiuto]);
