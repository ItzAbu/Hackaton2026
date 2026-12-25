import { expect, it } from "vitest";
import { filterSearch, readFilters, withFilters } from "./listUrl";

const START = { status: "all", game: "all", position: "all", decision: "all", requests: "all", sort: "recent" };

it("nell'indirizzo solo i filtri scelti, e si rileggono uguali", () => {
  expect(filterSearch(START)).toBe("");
  const search = filterSearch({ ...START, decision: "none", requests: "open", sort: "score" });
  expect(search).toBe("?decisione=none&richieste=open&ordine=score");
  expect(readFilters(search)).toEqual({ status: null, game: null, position: null, decision: "none", requests: "open", sort: "score" });
});

it("gli altri parametri restano, i filtri tolti spariscono", () => {
  expect(withFilters("?new=1&decisione=hold&stato=finished", { ...START, status: "finished" })).toBe("?new=1&stato=finished");
  expect(withFilters("?richieste=open", START)).toBe("");
});
