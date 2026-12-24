# Northgate Jobs

A demo job board on its own origin. **The companies, towns and jobs are made up.** Its assistant reads the job ad you have open and asks SkillEscape, another website, which skills test fits it. It runs on the official browser runtime of the [open agentic web](https://github.com/cognizant-ai-labs/agentic-web), not on SkillEscape's own engine: two different programs that understand each other.

What happens when you ask "Which skills test fits this job?":

1. The agent reads the open job with the page's only action, `get_open_job`.
2. It writes one short question for SkillEscape. A card shows it, and you allow or decline. Before you allow, the page does not load SkillEscape's agents.
3. SkillEscape's network answers with a plan of rooms and its address. One click opens the plan on SkillEscape.
4. For a job SkillEscape has no rooms for, such as the barista, the assistant should say so.

## Run it on your machine

You need Node 22, this repository and a copy of the official one, in a folder we call `$AGENTIC_WEB`:

    git clone https://github.com/cognizant-ai-labs/agentic-web

1. Start SkillEscape on port 3000 with the website it serves (`WEB_DIST`), `WEB_URL=http://127.0.0.1:3000`, a model (`AGENTIC_LLM_...` in `server/.env.example`) and `AGENTIC_ROUTER_ORIGINS=http://localhost:8080`.
2. From the root of this repository, start the board:

       node $AGENTIC_WEB/skills/agentify-website/scripts/serve_site.mjs tools/bacheca-lavoro --port 8080 --open-as localhost

3. Open http://localhost:8080. Keep the two host names different, `localhost` here and `127.0.0.1` for SkillEscape: on one host name, the runtime's local cookie with your own key, if you add one, reaches the other site.

Checks:

    node --test "tools/bacheca-lavoro/tests/*.test.mjs"
    node $AGENTIC_WEB/skills/agentify-website/scripts/check_partner.mjs http://127.0.0.1:3000/skillescape_guide --origin http://localhost:8080
    node $AGENTIC_WEB/conformance/check_site.mjs http://localhost:8080/northgate_jobs --local-site

## Publish it

It is a static site: no server and no secrets. SkillEscape must be online first.

1. In a copy of this folder, change SkillEscape's address in the three files that hold it, then build again:

       sed -i 's#http://127.0.0.1:3000#https://YOUR-SKILLESCAPE#g' jobs.js northgate_jobs.hocon agent-manifest.json
       node $AGENTIC_WEB/skills/agentify-website/scripts/build_network.mjs northgate_jobs.hocon --manifest agent-manifest.json
       node --test "tests/*.test.mjs"

2. Upload the folder to a static host. On Netlify, `_headers` sets the headers. On GitHub Pages, add an empty `.nojekyll` file, or `.well-known/` is left out; Pages sends the CORS header by itself but not the policy for `runtime/sandbox-worker.js`, which this site does not use.
3. On SkillEscape's server, set `AGENTIC_ROUTER_ORIGINS` to the board's origin, such as `https://board.example`: no path and no final slash. Visitors can then chat without a key, and SkillEscape pays within its usual limits. An origin has no path, so on a shared host such as `name.github.io` this allows every page of that name.
4. Run `check_partner.mjs` and `check_site.mjs` again on the public addresses, without `--local-site`.

Without step 3 the browser blocks the call to the model, and visitors need their own key in **AI model settings**.

## What leaves the page

- Your messages and the open job go to the AI model through SkillEscape's server, or to your own provider if you add a key.
- The question for SkillEscape's agents goes after you allow it. The card shows its first 140 characters. **Always allow** skips the card until you reload the page.
- The assistant is told not to put names, emails or phone numbers in a question. The runtime does not filter them, so read the card.
- SkillEscape's network runs in your browser on the same model. It gets the question only: no chat history and no actions of this page.
- Other agent sites can load this site's network, `northgate_jobs`, but not its action, which works only on this page.

## What is copied and what is ours

From [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web), `skills/agentify-website`, commit `6d14439`, Apache-2.0 (the text is in `runtime/LICENSE.txt`):

| Files | State |
| --- | --- |
| `runtime/` | Copied, not changed. It is itself an edited copy of nsdeploy's runtime: see `runtime/README.md` |
| `tests/scripted_model.mjs` | Copied, not changed |
| `site.js`, `assistant.css`, `northgate_jobs.hocon`, `agent-manifest.json`, `links.json`, `_headers`, the assistant section in `index.html` | Adapted from its templates and guide |
| `northgate_jobs.network.json`, `agent-mcp.json`, `.well-known/`, `bridge/` | Written by its build script. Do not edit them: change the `.hocon` or the manifest and build again |

Ours: `jobs.js`, `page.js`, `site-actions.js`, `styles.css`, `favicon.svg`, `tests/board.test.mjs`, the rest of `index.html` and the texts. This repository has no licence yet.
