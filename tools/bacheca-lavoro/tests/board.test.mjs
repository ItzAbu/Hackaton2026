// Run from the repository root: node --test "tools/bacheca-lavoro/tests/*.test.mjs"
// Uses the real runtime and the real page code with a scripted model: no network, no key.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { JOBS, SKILLESCAPE, openJob } from "../jobs.js";
import { registerActions } from "../site-actions.js";
import { needsKey } from "../site.js";
import { ScriptedModel } from "./scripted_model.mjs";

const NAME = "northgate_jobs";
const BASE = "http://localhost:8080";
const PARTNER = `${SKILLESCAPE}/skillescape_guide`;
const text = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
const config = JSON.parse(await text(`${NAME}.network.json`));
const manifest = JSON.parse(await text("agent-manifest.json"));
const network = new AgentNetwork(config, NAME);

async function ask(steps, question, more = {}) {
  const actions = new ActionRegistry();
  await registerActions({ register: actions.register.bind(actions, { base: BASE, network: NAME }) });
  const model = new ScriptedModel(steps);
  const ctx = {
    network, manifest, actions, baseOrigin: BASE, displayOrigin: new URL(BASE).host, trace: new TraceBus(),
    isTop: true, frontMan: network.findFrontMan(), history: [], llm: model, ...more,
  };
  return { model, reply: await runAgent(ctx, ctx.frontMan, question, null, []) };
}

test("the network is valid and closed: one agent, one read, one partner", () => {
  assert.deepEqual(validateNetwork(network).errors, []);
  assert.equal(network.findFrontMan(), manifest.networks[0].front_man);
  assert.deepEqual(network.getAgentSpec("jobs_assistant").tools, ["website_get_open_job", PARTNER]);
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.deepEqual(manifest.actions.agentTools, ["get_open_job"]);
});

test("the partner's address is the same in every file (it changes before publishing)", () => {
  assert.deepEqual(manifest.allowed_peers, [SKILLESCAPE]);
  assert.equal(manifest.llm_router.base_url, `${SKILLESCAPE}/api/agentic/llm`);
  assert.deepEqual(Object.keys(config.link_labels), [PARTNER]);
});

test("the page says that the companies are made up, and no ad has contacts", async () => {
  assert.match(await text("index.html"), /Demo site, made-up companies/);
  assert.equal(JOBS.length, 4);
  assert.doesNotMatch(JSON.stringify(JOBS), /@|https?:|www\.|\d{5}/);
});

test("the open job follows the address, and an unknown address opens the first one", () => {
  for (const job of JOBS) assert.equal(openJob(`#${job.id}`), job);
  assert.equal(openJob("#nothing"), JOBS[0]);
});

test("the agent reads the job the visitor has open", async (t) => {
  globalThis.location = { hash: "#barista" };
  t.after(() => delete globalThis.location);
  const { model } = await ask([{ tool: "website_get_open_job" }, { text: "ok" }], "What will I do?");
  const receipt = model.toolResults(1)[0];
  assert.equal(receipt.status, "succeeded");
  assert.equal(receipt.result.job.title, "Barista");
  assert.equal(receipt.result.partner.link, `${SKILLESCAPE}/`);
});

test("the question for SkillEscape waits for the visitor, and a no sends nothing", async (t) => {
  t.mock.method(globalThis, "fetch", () => assert.fail("nothing may leave before consent"));
  const request = "Plan an assessment: junior electrician, wire sockets and lights, find faults, 30 minutes at most.";
  const cards = [];
  const { model } = await ask(
    [{ tool: "skillescape_guide", arguments: { request } }, { text: "You said no." }],
    "Which skills test fits this job?",
    { requestConsent: async (info) => (cards.push(info), "decline") },
  );
  assert.equal(cards.length, 1);
  assert.equal(cards[0].requestText, request);
  assert.match(JSON.stringify(model.calls[1].messages.at(-1)), /The user declined to contact/);
});

test("the chat asks for a key only when nobody else pays", () => {
  assert.equal(needsKey({ publisherFundedLLM: true }), false);
  assert.equal(needsKey({}), true);
  assert.equal(needsKey({ byokKey: "x" }), false);
});
