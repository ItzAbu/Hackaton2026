import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { HelpPage } from "./HelpPage";
import { LegalPage } from "./LegalPage";
import { PrivacyPage } from "./PrivacyPage";

const count = (html: string) => (html.match(/<(li|dt|dd|tr|details)\b/g) ?? []).length;

it("privacy e aiuto: italiano se non si dice altro, inglese con le stesse voci", () => {
  for (const Page of [PrivacyPage, HelpPage]) {
    const standard = renderToStaticMarkup(<Page />);
    const en = renderToStaticMarkup(<Page lang="en" />);
    expect(standard).toBe(renderToStaticMarkup(<Page lang="it" />));
    expect(count(en)).toBe(count(standard));
  }
  expect(renderToStaticMarkup(<PrivacyPage lang="en" />)).toContain("courtesy translation");
  expect(renderToStaticMarkup(<PrivacyPage />)).not.toContain("courtesy");
});

it("cookie e termini: prima di tutto l'avviso di bozza, stesse voci nelle due lingue, nessun contatto inventato", () => {
  for (const page of ["cookie", "terms"] as const) {
    const it = renderToStaticMarkup(<LegalPage page={page} lang="it" />);
    const en = renderToStaticMarkup(<LegalPage page={page} lang="en" />);
    const parts = (html: string) => (html.match(/<(h2|p|tr)\b/g) ?? []).length;
    expect(parts(en)).toBe(parts(it));
    expect(it.replace(/<[^>]+>/g, "")).toMatch(/^Bozza da far rivedere a un legale: non è ancora valida/);
    expect(en.replace(/<[^>]+>/g, "")).toMatch(/^Draft to be reviewed by a lawyer/);
    expect(en.split("[to be completed]").length).toBe(it.split("[da completare]").length);
    expect(it + en).not.toMatch(/@|\d{11}|S\.r\.l/i);
  }
});
