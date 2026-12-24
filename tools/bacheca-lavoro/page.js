// Draws the list of jobs and the open one. The page works without the assistant.
import { JOBS, SKILLESCAPE, openJob } from "./jobs.js";

const list = document.querySelector("#jobs");
const detail = document.querySelector("#open-job");

function element(tag, text, props = {}) {
  return Object.assign(document.createElement(tag), { textContent: text }, props);
}

function bullets(items) {
  const ul = document.createElement("ul");
  ul.append(...items.map((item) => element("li", item)));
  return ul;
}

function drawList(open) {
  list.replaceChildren(...JOBS.map((job) => {
    const link = element("a", "", { href: `#${job.id}` });
    if (job === open) link.setAttribute("aria-current", "true");
    link.append(element("strong", job.title), element("span", `${job.company}, ${job.place}`));
    const li = document.createElement("li");
    li.append(link);
    return li;
  }));
}

/** Writes the question in the chat. The visitor reads it and sends it. */
function askForTest() {
  const input = document.querySelector("#ns-input");
  // Without the assistant, its section says what went wrong
  if (!input) return document.querySelector("#assistant").scrollIntoView();
  document.querySelector('[data-ns-slot="chat"]').scrollIntoView({ block: "center" });
  input.value = "Which skills test fits this job?";
  input.focus({ preventScroll: true });
}

function draw() {
  const job = openJob();
  drawList(job);
  const button = element("button", "Find a skills test for this job", { type: "button", onclick: askForTest });
  detail.replaceChildren(
    element("h2", job.title, { id: "open-job-title", tabIndex: -1 }),
    element("p", `${job.company}, ${job.place}. ${job.hours}.`, { className: "facts" }),
    element("p", job.about),
    element("h3", "What you will do"),
    bullets(job.duties),
    element("h3", "What you need"),
    bullets(job.needs),
    element("p", job.test),
    button,
  );
}

document.querySelector("#partner").href = `${SKILLESCAPE}/`;
draw();
addEventListener("hashchange", () => {
  draw();
  // On a phone the open job is below the list: focus also scrolls to it
  document.querySelector("#open-job-title").focus();
});
