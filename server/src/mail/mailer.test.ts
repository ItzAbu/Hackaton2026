import { afterEach, expect, it, vi } from "vitest";
import { prisma } from "../db/client.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.doUnmock("nodemailer");
  vi.restoreAllMocks();
});

it("invio non riuscito: nel log solo il codice, e il messaggio resta all'amministratore, cifrato e una volta sola", async () => {
  vi.resetModules();
  vi.stubEnv("VITEST", "");
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("SMTP_URL", "smtp://127.0.0.1:1");
  const failure = Object.assign(new Error("550 mario@example.com sconosciuto"), { code: "EENVELOPE" });
  vi.doMock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: () => Promise.reject(failure) }) } }));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { sendMail } = await import("./mailer.js");
  const { listPending } = await import("./pending.js");
  const mine = async () => (await listPending()).filter((m) => m.to === "mario@example.com");
  try {
    for (const text of ["link-vecchio", "link-nuovo"]) expect(await sendMail({ to: "mario@example.com", subject: "S", text })).toBe(false);
    expect(await mine()).toMatchObject([{ subject: "S", text: "link-nuovo" }]);
    const row = await prisma.pendingMail.findFirstOrThrow({ where: { recipient: "mario@example.com" } });
    expect(Buffer.from(row.body, "base64").toString("latin1")).not.toContain("link-nuovo");
  } finally {
    await prisma.pendingMail.deleteMany({ where: { recipient: "mario@example.com" } });
  }
  expect(log).toHaveBeenCalledTimes(2);
  const line = log.mock.calls[0].join(" ");
  expect(line).toContain("EENVELOPE");
  expect(line).not.toContain("mario@example.com");
});
