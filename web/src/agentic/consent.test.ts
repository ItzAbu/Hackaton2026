import { describe, expect, it, vi } from "vitest";
import { createConsent } from "./consent";

const make = (yes: boolean, denyOrigins: string[] = []) => {
  const ask = vi.fn(async () => yes);
  const onTrace = vi.fn();
  return { ask, onTrace, consent: createConsent({ ask, onTrace, denyOrigins, selfOrigin: "https://noi.example" }) };
};

describe("consenso", () => {
  it("stessa origine senza domanda", async () => {
    const { consent, ask } = make(false);
    await consent.ensure({ origin: "https://noi.example:443/x", purpose: "p" });
    expect(ask).not.toHaveBeenCalled();
  });

  it("origine negata senza domanda", async () => {
    const { consent, ask, onTrace } = make(true, ["https://NO.example/", "non-un-url"]);
    await expect(consent.ensure({ origin: "https://no.example", purpose: "p" })).rejects.toMatchObject({ code: "ORIGIN_DENIED" });
    expect(ask).not.toHaveBeenCalled();
    expect(onTrace).toHaveBeenCalledWith(expect.objectContaining({ type: "error", code: "ORIGIN_DENIED" }));
  });

  it("una sola domanda in parallelo, poi ricordata", async () => {
    const { consent, ask, onTrace } = make(true);
    const req = { origin: "https://a.example", purpose: "p" };
    await Promise.all([consent.ensure(req), consent.ensure(req)]);
    await consent.ensure(req);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(onTrace).toHaveBeenCalledWith({ type: "consent", origin: "https://a.example", granted: true });
  });

  it("rifiuto", async () => {
    const { consent } = make(false);
    await expect(consent.ensure({ origin: "https://a.example", purpose: "p" })).rejects.toMatchObject({ code: "CONSENT_REFUSED" });
  });
});
