// Configurazione letta dal file .env (mai segreti nel codice)
import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variabile d'ambiente mancante: ${name}`);
  return value;
}

const isProduction = process.env.NODE_ENV === "production";

// Railway: senza WEB_URL si usa il dominio pubblico generato da Railway
if (!process.env.WEB_URL && process.env.RAILWAY_PUBLIC_DOMAIN) process.env.WEB_URL = `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;

// In produzione: segreto lungo e indirizzo pubblico obbligatori (link d'invito e CORS)
if (isProduction) {
  if ((process.env.JWT_SECRET ?? "").length < 32) throw new Error("JWT_SECRET deve avere almeno 32 caratteri in produzione");
  if (!process.env.WEB_URL) throw new Error("WEB_URL obbligatoria in produzione (indirizzo pubblico del sito)");
}

// Proxy di cui fidarsi per l'IP del client. Mai "tutti": chiunque potrebbe inventarsi l'IP con X-Forwarded-For
export function parseTrustProxy(value: string | undefined): string | false {
  const list = value?.trim();
  if (!list) return false;
  if (list.split(",").some((p) => /^(true|\d+|\*)$|\/0+$/i.test(p.trim()))) {
    throw new Error("TRUST_PROXY: indicare gli indirizzi dei proxy (IP o CIDR), non tutti né un numero di passaggi");
  }
  return list;
}

export const config = {
  isProduction,
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  port: Number(process.env.PORT ?? 3000),
  jwtSecret: required("JWT_SECRET"),
  webUrl: process.env.WEB_URL ?? "http://localhost:5173",
  // Cartella del sito compilato (web/dist): se impostata, il server serve anche il sito
  webDist: process.env.WEB_DIST,
  inviteTtlDays: 7,
  retentionDays: 180,
  // Azienda a cui sono legati i candidati della demo pubblica
  demoCompanyEmail: process.env.DEMO_COMPANY_EMAIL ?? "demo@example.com",
};
