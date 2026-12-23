// Testi della guida in italiano e inglese, e scelta della lingua.
// Ordine: ?lang=it|en (si salva), lingua salvata, lingua del browser.
import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import type { ErrorCode } from "../agentic/types";

export type Lang = "it" | "en";

const STORAGE_KEY = "skillescape.lang";

const isLang = (v: unknown): v is Lang => v === "it" || v === "en";
const fromUrl = () => new URLSearchParams(location.search).get("lang");

/** Solo per i browser che non permettono di salvare */
let unsaved: Lang | null = null;
const listeners = new Set<() => void>();

function stored(): Lang | null {
  // Scelta che non si è potuta salvare: vale più di quella vecchia rimasta nel browser
  if (unsaved) return unsaved;
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
}

function save(lang: Lang) {
  try {
    localStorage.setItem(STORAGE_KEY, lang);
    unsaved = null;
  } catch {
    unsaved = lang;
  }
}

export function detectLang(): Lang {
  const url = fromUrl();
  if (isLang(url)) return url;
  const first = navigator.languages?.[0] ?? navigator.language;
  return stored() ?? (first?.toLowerCase().startsWith("it") ? "it" : "en");
}

function setLang(lang: Lang) {
  save(lang);
  // L'URL vince sulla scelta salvata: va aggiornato, o il commutatore non avrebbe effetto
  const url = new URL(location.href);
  if (url.searchParams.has("lang")) {
    url.searchParams.set("lang", lang);
    history.replaceState(history.state, "", url);
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useGuideLang(): [Lang, (lang: Lang) => void] {
  const lang = useSyncExternalStore(subscribe, detectLang);
  useEffect(() => {
    const url = fromUrl();
    if (isLang(url)) save(url);
  }, []);
  return [lang, setLang];
}

const it = {
  title: "Chiedi alla guida",
  sub: "Chiedi come funzionano le valutazioni o quali stanze usare per un ruolo. Rispondono agenti che lavorano nel tuo browser.",
  launcher: "Chat con la guida",
  close: "Chiudi",
  language: "Lingua",
  loading: "Carico la guida…",
  loadFailed: "La guida non si è caricata.",
  retry: "Riprova",
  generic: "Qualcosa è andato storto. Controlla la connessione e riprova.",
  errors: {
    INVALID_NETWORK: "La rete non è valida: non è stata eseguita.",
    NETWORK_NOT_FOUND: "A questo indirizzo non c'è la rete indicata.",
    COMPOSITION_CYCLE: "Le reti si richiamano a vicenda: il ciclo è stato fermato.",
    COMPOSITION_DEPTH: "Troppe reti una dentro l'altra: fermato.",
    BUDGET_EXCEEDED: "Superato il limite di chiamate o di tempo per una risposta.",
    ORIGIN_DENIED: "Questo sito è nell'elenco di quelli bloccati: non è stato contattato.",
    CONSENT_REFUSED: "Hai rifiutato il contatto con questo sito.",
    CAPABILITY_UNAVAILABLE: "Uno strumento non è disponibile.",
    LLM_NOT_CONFIGURED: "Il modello non è configurato. Puoi usare la tua chiave, nel riquadro Modello.",
    LLM_ERROR: "Il modello non ha risposto correttamente. Riprova tra poco.",
    ACTION_INVALID_ARGS: "I dati proposti per l'azione non sono validi.",
    ACTION_REJECTED: "L'azione non è stata eseguita.",
    ACTION_UNKNOWN_OUTCOME: "Non si sa se l'azione è riuscita: controlla prima di riprovare.",
  } as Record<ErrorCode, string>,
  code: (code: string) => `Codice ${code}`,

  ownName: "Guida SkillEscape",
  chat: "Conversazione",
  talkingTo: "Stai parlando con",
  modelByok: (model: string, router: string) => `La tua chiave: modello ${model} su ${router}.`,
  modelMissing: "Modello non configurato: per avere risposte usa la tua chiave.",
  modelMock: "Modello finto, solo per prova: non risponde un vero modello.",
  modelSite: (model: string | null) => `Router del sito, modello ${model ?? "predefinito"}.`,
  moreQuestions: "Altre domande",
  tryAsking: "Prova a chiedere",
  yourQuestion: "La tua domanda",
  stop: "Ferma la risposta",
  send: "Invia domanda",
  notice: "Le domande vanno al fornitore del modello scelto: non scrivere dati personali. Le reti di altri siti si usano solo con il tuo consenso; chiavi e dati privati non vengono mai inviati a loro. Ogni domanda è a sé: la guida non ricorda le precedenti.",
  settings: "Impostazioni della guida",
  question: "Domanda: ",
  preparing: "Sto preparando la risposta…",
  stopped: "Risposta fermata.",
  failed: "Risposta non completata.",
  done: (action: string, id: string) => `Azione eseguita: ${action}. Identificativo: ${id}. Ricevuta:`,
  errorList: "Errori",

  activeNetwork: "Rete attiva",
  talkToNetwork: "Rete a cui parli",
  ownCaption: "La nostra rete di agenti",
  removeNetwork: (name: string) => `Rimuovi la rete ${name}`,
  remove: "Rimuovi",
  canCall: "Con la guida attiva, può chiamare anche le reti che colleghi.",
  connectOther: "Collega un'altra rete",
  urlExample: "https://esempio.it/nome_rete",
  connecting: "Collego…",
  connect: "Collega",
  connectTrace: "Traccia del collegamento",

  model: "Modello",
  useYourKey: "Usa la tua chiave",
  keyInfo: "La chiave resta in questo browser e passa dal server di SkillEscape solo per raggiungere il router scelto, senza essere salvata. Non va mai ad altri siti.",
  router: "Router",
  otherUrl: "Altro (URL)",
  routerAddress: "Indirizzo del router",
  routerList: "Il server inoltra solo ai router che ha in elenco.",
  key: "Chiave",
  saveHere: "Salva in questo browser",
  forgetKey: "Cancella chiave",
  useMyKey: "Usa la mia chiave",
  useSiteRouter: "Usa il router del sito",
  notes: {
    missing: "Servono router, modello e chiave.",
    noSave: "Il browser non permette di salvare la chiave (navigazione privata?).",
    noForget: "Il browser non permette di cancellare la chiave.",
    saved: "Chiave salvata. Le prossime domande usano il router scelto.",
    forgotten: "Chiave cancellata da questo browser.",
  },

  consentTitle: "Contattare un altro sito?",
  refuse: "Rifiuta",
  allow: "Consenti per questa sessione",
  site: "Sito",
  network: "Rete",
  purpose: "Scopo",
  consentInfo: "Il sito vedrà ciò che la guida gli invia. La tua chiave e i tuoi dati privati non gli vengono mandati.",
  confirmTitle: "Confermi questa azione?",
  cancel: "Annulla",
  confirm: "Conferma",
  action: "Azione",
  destination: "Destinazione",
  requestId: "Identificativo",
  dataSent: "Dati che verranno inviati:",

  trace: "Traccia",
  steps: (n: number) => `${n} ${n === 1 ? "passo" : "passi"}`,
  // Scopi e nomi scritti dal runtime (web/src/agentic), che parla italiano
  runtime: (text: string) => text,
  event: {
    router: (label: string) => `Modello usato: ${label}`,
    origin: (origin: string, purpose: string) => `Contatta ${origin}. Scopo: ${purpose}`,
    consent: (granted: boolean, origin: string) => `${granted ? "Hai dato" : "Hai negato"} il consenso per ${origin}`,
    network: (name: string, origin: string, depth: number) => `Apre la rete ${name} di ${origin} (livello ${depth})`,
    agent: (name: string, network: string) => `Lavora l'agente ${name} della rete ${network}`,
    tool: {
      agent: "Passa la richiesta all'agente",
      mcp: "Usa lo strumento MCP",
      network: "Chiama la rete",
      action: "Propone l'azione del sito",
    },
    slyData: (network: string, origin: string, keys: string[]) =>
      `Dati di contesto passati alla rete ${network} (${origin}): ${keys.length ? keys.join(", ") : "nessuno"}`,
    receipt: (action: string, id: string) => `Ricevuta dell'azione ${action} (identificativo ${id})`,
    /** Inizio della riga: segue il dettaglio scritto dal runtime */
    error: (code: ErrorCode) => `Errore ${code}:`,
  },
};

export type Texts = typeof it;

const EN_RUNTIME: Record<string, string> = {
  "usare gli strumenti MCP": "use MCP tools",
  "caricare una rete di agenti": "load an agent network",
};

const en: Texts = {
  title: "Ask the guide",
  sub: "Ask how assessments work or which rooms to use for a role. Agents running in your browser answer.",
  launcher: "Chat with the guide",
  close: "Close",
  language: "Language",
  loading: "Loading the guide…",
  loadFailed: "The guide could not be loaded.",
  retry: "Try again",
  generic: "Something went wrong. Check your connection and try again.",
  errors: {
    INVALID_NETWORK: "The network is not valid: it was not run.",
    NETWORK_NOT_FOUND: "The requested network is not at this address.",
    COMPOSITION_CYCLE: "The networks call each other: the cycle was stopped.",
    COMPOSITION_DEPTH: "Too many networks nested inside one another: stopped.",
    BUDGET_EXCEEDED: "The limit of calls or time for one answer was exceeded.",
    ORIGIN_DENIED: "This site is on the blocked list: it was not contacted.",
    CONSENT_REFUSED: "You refused contact with this site.",
    CAPABILITY_UNAVAILABLE: "A tool is not available.",
    LLM_NOT_CONFIGURED: "The model is not configured. You can use your own key, in the Model box.",
    LLM_ERROR: "The model did not answer correctly. Try again shortly.",
    ACTION_INVALID_ARGS: "The data proposed for the action is not valid.",
    ACTION_REJECTED: "The action was not carried out.",
    ACTION_UNKNOWN_OUTCOME: "It is unknown whether the action succeeded: check before trying again.",
  },
  code: (code) => `Code ${code}`,

  ownName: "SkillEscape Guide",
  chat: "Conversation",
  talkingTo: "You are talking to",
  modelByok: (model, router) => `Your key: model ${model} on ${router}.`,
  modelMissing: "No model configured: use your own key to get answers.",
  modelMock: "Mock model, for testing only: no real model is answering.",
  modelSite: (model) => `Site router, model ${model ?? "default"}.`,
  moreQuestions: "More questions",
  tryAsking: "Try asking",
  yourQuestion: "Your question",
  stop: "Stop the answer",
  send: "Send question",
  notice: "Questions go to the provider of the chosen model: do not write personal data. Other sites' networks are used only with your consent; keys and private data are never sent to them. Each question stands alone: the guide does not remember earlier ones.",
  settings: "Guide settings",
  question: "Question: ",
  preparing: "Preparing the answer…",
  stopped: "Answer stopped.",
  failed: "Answer not completed.",
  done: (action, id) => `Action carried out: ${action}. Request ID: ${id}. Receipt:`,
  errorList: "Errors",

  activeNetwork: "Active network",
  talkToNetwork: "Network you are talking to",
  ownCaption: "Our agent network",
  removeNetwork: (name) => `Remove network ${name}`,
  remove: "Remove",
  canCall: "When the guide is active, it can also call the networks you connect.",
  connectOther: "Connect another network",
  urlExample: "https://example.com/network_name",
  connecting: "Connecting…",
  connect: "Connect",
  connectTrace: "Connection trace",

  model: "Model",
  useYourKey: "Use your own key",
  keyInfo: "The key stays in this browser and passes through the SkillEscape server only to reach the chosen router, without being stored. It never goes to other sites.",
  router: "Router",
  otherUrl: "Other (URL)",
  routerAddress: "Router address",
  routerList: "The server only forwards to the routers on its list.",
  key: "Key",
  saveHere: "Save in this browser",
  forgetKey: "Delete key",
  useMyKey: "Use my key",
  useSiteRouter: "Use the site router",
  notes: {
    missing: "Router, model and key are required.",
    noSave: "The browser does not allow saving the key (private browsing?).",
    noForget: "The browser does not allow deleting the key.",
    saved: "Key saved. Your next questions use the chosen router.",
    forgotten: "Key deleted from this browser.",
  },

  consentTitle: "Contact another site?",
  refuse: "Refuse",
  allow: "Allow for this session",
  site: "Site",
  network: "Network",
  purpose: "Purpose",
  consentInfo: "The site will see what the guide sends to it. Your key and private data are not sent to it.",
  confirmTitle: "Confirm this action?",
  cancel: "Cancel",
  confirm: "Confirm",
  action: "Action",
  destination: "Destination",
  requestId: "Request ID",
  dataSent: "Data that will be sent:",

  trace: "Trace",
  steps: (n) => `${n} ${n === 1 ? "step" : "steps"}`,
  runtime: (text) => EN_RUNTIME[text] ?? text.replace(/^router del sito/, "site router"),
  event: {
    router: (label) => `Model used: ${label}`,
    origin: (origin, purpose) => `Contacting ${origin}. Purpose: ${purpose}`,
    consent: (granted, origin) => `You ${granted ? "gave" : "denied"} consent for ${origin}`,
    network: (name, origin, depth) => `Opening network ${name} from ${origin} (level ${depth})`,
    agent: (name, network) => `Agent ${name} of network ${network} is working`,
    tool: {
      agent: "Passing the request to agent",
      mcp: "Using MCP tool",
      network: "Calling network",
      action: "Proposing site action",
    },
    slyData: (network, origin, keys) => `Context data passed to network ${network} (${origin}): ${keys.length ? keys.join(", ") : "none"}`,
    receipt: (action, id) => `Receipt for action ${action} (request ID ${id})`,
    error: (code) => `Error ${code}: ${en.errors[code]}`,
  },
};

export const TEXT: Record<Lang, Texts> = { it, en };

/** Lingua della guida per finestre, riquadri e traccia */
export const LangContext = createContext<Lang>("it");
export const useT = () => TEXT[useContext(LangContext)];
