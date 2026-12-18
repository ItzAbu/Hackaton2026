// Netlify Scheduled Function: una pulizia al giorno dei dati scaduti (stessa di startRetentionJob, docs/dati.md)
export default async (): Promise<Response> => {
  process.env.DATABASE_URL ??= process.env.NETLIFY_DATABASE_URL;
  process.env.WEB_URL ??= process.env.URL;
  process.env.NODE_ENV ??= "production";
  const { prisma } = await import("../src/db/client.js");
  const { purgeExpired } = await import("../src/telemetry/retention.js");
  const removed = await purgeExpired(prisma);
  console.log(`Pulizia dati scaduti: ${removed} candidati cancellati`);
  return new Response(null, { status: 204 });
};

export const config = { schedule: "@daily" };
