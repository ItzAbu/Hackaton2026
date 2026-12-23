import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Markdown } from "./Markdown";

const html = (text: string, streaming = false) => renderToStaticMarkup(<Markdown text={text} streaming={streaming} />);

it("paragrafi, titoli, grassetto, corsivo e codice", () => {
  expect(html("## Stanze\n\nPrima **Apprendista** e *poi* `el-aiuto`.\nA capo.")).toBe(
    '<p class="gd-md-title"><strong>Stanze</strong></p><p>Prima <strong>Apprendista</strong> e <em>poi</em> <code>el-aiuto</code>.\nA capo.</p>',
  );
  expect(html("***tutto***")).toBe("<p><strong><em>tutto</em></strong></p>");
});

it("nomi con trattini bassi, prodotti e asterischi spaiati restano testo", () => {
  for (const text of ["room_catalog e list_rooms", "2*3*4 = 24", "costa 5 * 3", "[mock] ok", "a ** b", "`aperto"]) expect(html(text)).toBe(`<p>${text}</p>`);
});

it("elenchi, anche annidati e con righe vuote in mezzo", () => {
  expect(html("1. **A**\n   - 6 minuti\n   - logica\n\n2. B\nfine riga\n\nDopo")).toBe(
    '<ol start="1"><li><p><strong>A</strong></p><ul><li>6 minuti</li><li>logica</li></ul></li><li><p>B\nfine riga</p></li></ol><p>Dopo</p>',
  );
  expect(html("- a\n- b\n1. c")).toBe('<ul><li>a</li><li>b</li></ul><ol start="1"><li>c</li></ol>');
});

it("tabelle semplici: le celle mancanti restano vuote, quelle in più si tolgono", () => {
  expect(html("| Stanza | Min |\n| --- | ---: |\n| A | 6 |\n| B |\n| C | 1 | x |")).toContain(
    '<thead><tr><th scope="col">Stanza</th><th scope="col">Min</th></tr></thead><tbody><tr><td>A</td><td>6</td></tr><tr><td>B</td><td></td></tr><tr><td>C</td><td>1</td></tr></tbody>',
  );
});

it("link solo https, con il sito vero accanto", () => {
  expect(html("[skillescape.it](https://evil.example/x)")).toBe(
    '<p><a href="https://evil.example/x" target="_blank" rel="noopener noreferrer">skillescape.it</a> (evil.example)</p>',
  );
  expect(html("[a](https://noi.example@evil.example/)")).toContain("(evil.example)");
  for (const href of ["javascript:alert(1)", "http://x.example", "data:text/html,x", "//x.example", "/company", "https://", "JaVaScRiPt:alert`1`"])
    expect(html(`[testo](${href})`), href).not.toContain("<a");
});

it("l'HTML del modello resta testo", () => {
  const out = html('<img src=x onerror=alert(1)>\n\n- <script>alert(1)</script>\n\n**<b onclick="x">**\n\n```\n</code></pre><svg onload=x>\n```');
  expect(out).not.toMatch(/<(img|script|b |svg)/);
  expect(out).toContain("&lt;img src=x onerror=alert(1)&gt;");
});

it("mentre arriva non si vedono segni a metà", () => {
  const full = "Ecco:\n\n1. **Aiuto elettricista** con `el-aiuto` e [guida](https://x.example/a)\n2. Altro";
  for (let n = 1; n <= full.length; n++) {
    const text = html(full.slice(0, n), true).replace(/<[^>]*>/g, "");
    expect(text, full.slice(0, n)).not.toMatch(/\*|`|https:|^1/);
  }
  expect(html("Testo **in arr", true)).toBe("<p>Testo <strong>in arr</strong></p>");
  expect(html("```js\nconst a = 1", true)).toContain("<code>const a = 1</code>");
});

it("input ostili: nessun blocco e nessuna ricorsione senza fine", () => {
  const start = performance.now();
  for (const piece of ["**a", "*a ", "_a", "[", "[a](", "[a](https://x", "`", "> ", "- ", "1. ", "|--|\n", "\\", "#", "*_"]) {
    html(piece.repeat(39_000 / piece.length), true);
    html(`${piece.repeat(1_900 / piece.length)}\n\n`.repeat(20), true);
  }
  html(Array.from({ length: 200 }, (_, i) => `${" ".repeat(i * 2)}- x`).join("\n"));
  html("a".repeat(2_000_000));
  expect(performance.now() - start).toBeLessThan(4_000);
});
