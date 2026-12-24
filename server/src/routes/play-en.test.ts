// L'inglese viaggia solo nelle demo pubbliche, e l'aiuto inglese solo quando lo si chiede.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { prisma } from "../db/client.js";
import { toEnglish } from "../rooms/demo/en.js";
import { createCandidate, get, post, registerCompany } from "./test-helpers.js";

const email = `test-en-${Date.now()}@example.com`;
let app: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
});

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email } });
  await app.close();
  await prisma.$disconnect();
});

/** Entra, apre la prima stanza e chiede un aiuto. */
async function playFirstRoom(play: string) {
  const info = (await get(app, play)).json();
  await post(app, `${play}/consent`, { accepted: true, version: info.consent.version });
  await post(app, `${play}/start`, { language: "python" });
  const roomId = info.rooms[0].id as string;
  const room = (await get(app, `${play}/rooms/${roomId}`)).json();
  const hint = (await post(app, `${play}/rooms/${roomId}/hint`, { puzzleId: room.puzzles[0].id })).json();
  return { info, room, hint };
}

describe("inglese nella partita", () => {
  it.each(["sviluppatore", "elettricista"])("demo %s: testi inglesi, aiuto solo su richiesta", async (role) => {
    const { token } = (await post(app, "/api/demo", { role })).json();
    const { info, room, hint } = await playFirstRoom(`/api/play/${token}`);
    expect(info.en.consentText).toContain("the Italian text prevails");
    expect(Object.keys(info.en.rooms)).toEqual(info.rooms.map((r: { id: string }) => r.id));
    expect(info.en.roleTitle).not.toBe(info.role.title);
    expect(Object.keys(room.en.puzzles)).toEqual(room.puzzles.map((p: { id: string }) => p.id));
    expect(Object.keys(room.en.props)).toEqual(room.scene.props.map((p: { id: string }) => p.id));
    expect(hint.en).toBe(toEnglish(hint.hint));
    expect(hint.en).not.toBe(hint.hint);
    expect(JSON.stringify([info, room])).not.toContain(hint.en);
  });

  it("invito normale: nessun en", async () => {
    const auth = await registerCompany(app, email);
    const { play } = await createCandidate(app, auth);
    const { info, room, hint } = await playFirstRoom(play);
    expect(info).not.toHaveProperty("en");
    expect(room).not.toHaveProperty("en");
    expect(hint.hint).toBeTruthy();
    expect(hint).not.toHaveProperty("en");
  });
});
