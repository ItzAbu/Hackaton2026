import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Invite } from "./api";
import { InviteRow } from "./InboxPage";

const row = (over: Partial<Invite>) =>
  renderToStaticMarkup(
    <InviteRow
      invite={{
        id: "1", companyName: "Acme", roomTitle: "Sviluppatore", status: "invited", invitedAt: "2026-12-01T10:00:00Z",
        expiresAt: new Date(Date.now() + 6 * 86_400_000).toISOString(), finishedAt: null, playUrl: null, ...over,
      }}
    />,
  );

describe("InviteRow", () => {
  it("in corso: niente scadenza dell'invito", () => {
    const html = row({ status: "in_progress" });
    expect(html).toContain("Il tempo sta scorrendo: riprendi ora");
    expect(html).not.toContain("Scade");
  });
  it("tempo scaduto dopo aver giocato: Concluso", () => {
    const html = row({ status: "expired", finishedAt: "2026-12-02T10:00:00Z" });
    expect(html).toContain(">Concluso<");
    expect(html).not.toContain("Scaduto");
  });
  it("azienda chiusa: lo dice, senza scadenza né pulsante", () => {
    const html = row({ status: "company_closed" });
    expect(html).toContain(">Non più giocabile<");
    expect(html).toContain("L&#x27;azienda non è più attiva");
    expect(html).not.toContain("Scade");
  });
  it("invito mai giocato: scadenza, poi Scaduto", () => {
    expect(row({})).toContain("Scade tra 6 giorni");
    expect(row({ status: "expired" })).toContain(">Scaduto<");
  });
});

it("un invito concluso dice chi decide e a chi scrivere", () => {
  const html = renderToStaticMarkup(<InviteRow invite={{ id: "1", companyName: "Alfa", roomTitle: "R", status: "completed", invitedAt: "2026-12-01", expiresAt: "2026-12-30", finishedAt: "2026-12-02", playUrl: null }} />);
  expect(html).toContain("Alfa riceve il risultato e decide una persona.");
});
