import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.doUnmock("nodemailer");
  vi.restoreAllMocks();
});

it("invio non riuscito: nel log solo il codice, mai il destinatario", async () => {
  vi.resetModules();
  vi.stubEnv("VITEST", "");
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("SMTP_URL", "smtp://127.0.0.1:1");
  const failure = Object.assign(new Error("550 mario@example.com sconosciuto"), { code: "EENVELOPE" });
  vi.doMock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: () => Promise.reject(failure) }) } }));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { sendMail } = await import("./mailer.js");
  expect(await sendMail({ to: "mario@example.com", subject: "S", text: "T" })).toBe(false);
  expect(log).toHaveBeenCalledTimes(1);
  const line = log.mock.calls[0].join(" ");
  expect(line).toContain("EENVELOPE");
  expect(line).not.toContain("mario@example.com");
});
