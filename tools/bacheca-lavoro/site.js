// Boots the official browser runtime in the page.
// Adapted from skills/agentify-website/templates/site.js in cognizant-ai-labs/agentic-web
// (Apache-2.0, see runtime/LICENSE.txt). Changed for this site: written as functions, and
// without the confirmation dialog, because this site only reads.

const GREETING = "I can answer questions about the job you have open. I can also ask SkillEscape which skills test fits it: you read my question first and decide if it goes.";

/** True when the site does not pay for the model and the visitor gave no key. */
export function needsKey(engine) {
  return !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
}

/** Names the newest consent card and moves focus to its title, so a stray Enter answers nothing. */
function focusConsentCard() {
  const card = [...document.querySelectorAll("#ns-msgs .ns-consent")].at(-1);
  const title = card?.querySelector(".ns-consent-title");
  if (!title) return;
  card.setAttribute("role", "group");
  card.setAttribute("aria-label", title.textContent);
  const active = document.activeElement;
  if (active && active !== document.body && !active.closest("#agent-app")) return;
  title.tabIndex = -1;
  title.focus();
}

async function start() {
  const status = document.querySelector("#assistant-status");
  const siteBase = new URL("./", import.meta.url).href;
  try {
    // Loaded here, so a missing or broken runtime is reported too
    const { boot } = await import("./runtime/index.js");
    const { engine } = await boot("#agent-app", {
      originUrl: siteBase,
      sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
    });
    const defaultConsent = engine.onConsent;
    engine.onConsent = async (info) => {
      const answer = defaultConsent(info); // adds the card at once
      focusConsentCard();
      const decision = await answer;
      if (!document.activeElement || document.activeElement === document.body) document.querySelector("#ns-input")?.focus();
      return decision;
    };
    document.querySelector("#ns-input").setAttribute("aria-label", "Your question");
    const missing = needsKey(engine);
    status.textContent = missing
      ? "The assistant needs your AI provider key. Add it in AI model settings below."
      : "The assistant is ready.";
    if (!missing) document.querySelector("#ns-msgs .ns-msg.bot").textContent = GREETING;
  } catch (error) {
    status.textContent = "The assistant could not load. You can still read the jobs.";
    console.error("Assistant startup failed", error);
  }
}

// Only in a browser: the Node tests import this file too
if (typeof window !== "undefined") await start();
