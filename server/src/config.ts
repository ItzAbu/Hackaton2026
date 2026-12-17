// Configurazione letta dal file .env (mai segreti nel codice)
import "dotenv/config";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variabile d'ambiente mancante: ${name}`);
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  jwtSecret: required("JWT_SECRET"),
  webUrl: process.env.WEB_URL ?? "http://localhost:5173",
  // Cartella del sito compilato (web/dist): se impostata, il server serve anche il sito
  webDist: process.env.WEB_DIST,
  inviteTtlDays: 7,
  retentionDays: 180,
};
