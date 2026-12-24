// Nomi inglesi del catalogo, che è in italiano: gli altri siti e la guida in inglese li leggono dall'MCP.
// Ciò che manca resta in italiano: mcp.test.ts controlla che non manchi nulla.
import type { RoleId } from "../rooms/catalog.js";

const TITLES: Record<string, string> = {
  Sviluppatore: "Developer",
  Elettricista: "Electrician",
  "Sistemista di rete": "Network technician",
  Stagista: "Intern",
  "Project manager": "Project Manager",
  "Assistente di progetto": "Project Assistant",
  "Coordinatore di progetto": "Project Coordinator",
  "Project manager senior": "Senior Project Manager",
  "Responsabile dei progetti": "Head of Projects",
  "Junior Developer": "Junior Developer",
  "Mid Developer": "Mid Developer",
  "Senior Developer": "Senior Developer",
  "Tech Lead": "Tech Lead",
  Apprendista: "Apprentice",
  "Aiuto elettricista": "Electrician's Mate",
  "Elettricista qualificato": "Qualified Electrician",
  "Elettricista specializzato": "Specialist Electrician",
  "Responsabile tecnico": "Technical Manager",
  "Tecnico di rete": "Network Support",
  Sistemista: "Network Engineer",
  "Sistemista specializzato": "Senior Network Engineer",
  "Responsabile IT": "IT Manager",
};

const SKILLS: Record<string, string> = {
  "lettura-codice": "Code reading",
  debug: "Debugging",
  logica: "Logic",
  complessita: "Complexity",
  git: "Git",
  asincrono: "Async code",
  sql: "SQL",
  http: "HTTP",
  concorrenza: "Concurrency",
  architettura: "Architecture",
  incidenti: "Incident handling",
  sicurezza: "Safety",
  circuiti: "Circuits",
  normativa: "Regulations",
  diagnosi: "Fault finding",
  calcolo: "Calculation",
  reti: "Networks",
  priorita: "Priorities",
  pianificazione: "Planning",
  comprensione: "Understanding requests",
  controllo: "Checking",
  precisione: "Accuracy",
};

/** Per il test: un nome nuovo del catalogo deve avere la sua traduzione */
export const hasEnglish = (name: string) => Object.hasOwn(TITLES, name) || Object.hasOwn(SKILLS, name);
const own = (table: Record<string, string>, key: string) => (Object.hasOwn(table, key) ? table[key] : key);
export const titleEn = (title: string) => own(TITLES, title);
/** "sicurezza" è la sicurezza sul lavoro per l'elettricista, quella informatica per gli altri */
export const skillEn = (skill: string, role: RoleId) => (skill === "sicurezza" && role !== "elettricista" ? "Security" : own(SKILLS, skill));
