// The one thing the assistant can do on this page: read the job the visitor has open.
import { SKILLESCAPE, openJob } from "./jobs.js";

export function registerActions(actions) {
  actions.register({
    name: "get_open_job",
    description: "Read the job ad the visitor has open now, and the link to SkillEscape's site. Call it before you answer about a job, and again in each turn: the visitor can open another job. Changes nothing.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => ({ job: { ...openJob() }, partner: { name: "SkillEscape", link: `${SKILLESCAPE}/` } }),
  });
}
