// L'inglese viaggia nelle demo pubbliche e, con ENGLISH_GAMES=1, nei giochi completi; l'aiuto inglese solo quando lo si chiede.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app.js";
import { config } from "../config.js";
import { prisma } from "../db/client.js";
import { getRoom, roleRoomIds } from "../rooms/catalog.js";
import { toEnglish } from "../rooms/demo/en.js";
import { addCompanyRoom } from "../rooms/registry.js";
import { createCandidate, get, post, registerCompany } from "./test-helpers.js";

const email = `test-en-${Date.now()}@example.com`;
let app: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  app = await buildApp({ logger: false });
  await app.ready();
});

afterEach(() => { config.englishGames = false; });

afterAll(async () => {
  await prisma.company.deleteMany({ where: { email: { endsWith: email } } });
  await app.close();
  await prisma.$disconnect();
});

/** Invito vero (non demo) al gioco indicato. */
async function invite(role: string, gameId: string | null = null) {
  const auth = await registerCompany(app, `${role}${Math.random()}-${email}`);
  const { id, play } = await createCandidate(app, auth);
  await prisma.candidate.update({ where: { id }, data: { role, gameId } });
  return play;
}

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

/** Consenso, stanze, enigmi e aiuto in inglese, ognuno al suo posto. */
function expectEnglish({ info, room, hint }: Awaited<ReturnType<typeof playFirstRoom>>) {
  expect(info.consent.en).toContain("the Italian text prevails");
  expect(Object.keys(info.en.rooms)).toEqual(info.rooms.map((r: { id: string }) => r.id));
  expect(info.en.roleTitle).not.toBe(info.role.title);
  expect(Object.keys(room.en.puzzles)).toEqual(room.puzzles.map((p: { id: string }) => p.id));
  expect(Object.keys(room.en.props)).toEqual(room.scene.props.map((p: { id: string }) => p.id));
  expect(hint.en).toBe(toEnglish(hint.hint, info.role.id));
  expect(hint.en).not.toBe(hint.hint);
  expect(JSON.stringify([info, room])).not.toContain(hint.en);
}

describe("inglese nella partita", () => {
  it.each(["sviluppatore", "elettricista"])("demo %s: testi inglesi, aiuto solo su richiesta", async (role) => {
    const { token } = (await post(app, "/api/demo", { role })).json();
    expectEnglish(await playFirstRoom(`/api/play/${token}`));
  });

  it.each(["sviluppatore", "elettricista"])("invito vero %s: testi inglesi solo con ENGLISH_GAMES", async (role) => {
    const play = await invite(role);
    const off = (await get(app, play)).json();
    expect(off).not.toHaveProperty("en");
    expect(off.consent).not.toHaveProperty("en");
    config.englishGames = true;
    expectEnglish(await playFirstRoom(play));
  });

  it.each([["spento", "elettricista", null], ["con una stanza dell'azienda", "elettricista", "elettricista:el-apprendista,az-inglese"]])("%s: nessun en in tutta la partita", async (_, role, gameId) => {
    if (gameId) {
      config.englishGames = true;
      addCompanyRoom({ ...getRoom(roleRoomIds(role)[1]!)!, id: "az-inglese", companyId: "c1", puzzles: [] });
    }
    const { info, room, hint } = await playFirstRoom(await invite(role, gameId));
    expect(info.rooms).toHaveLength(gameId ? 2 : 5);
    for (const answer of [info, info.consent, room, hint]) expect(answer).not.toHaveProperty("en");
    expect(hint.hint).toBeTruthy();
  });
});
