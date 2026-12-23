import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { HelpPage } from "./HelpPage";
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
