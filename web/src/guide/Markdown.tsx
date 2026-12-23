// Le risposte del modello usano un po' di markdown: qui diventa elementi React, mai HTML.
// Quello che non si riconosce (anche i tag) resta testo.
import { Fragment, memo, type ReactNode } from "react";

// shortcut: oltre questi limiti il testo resta com'è, senza formattazione; alzarli se servono risposte più lunghe
const MAX_TEXT = 40_000;
const MAX_INLINE = 2_000;
const MAX_DEPTH = 4;

const ITEM = /^(\s*)([-*+•]|(\d{1,4})[.)])\s+(\S.*)$/;
const HEADING = /^\s{0,3}#{1,6}\s+(\S.*)$/;
const FENCE = /^\s*(```|~~~)/;
const QUOTE = /^\s*>\s?/;
const RULE = /^\s*(-{3,}|\*{3,}|_{3,})\s*$/;
// Trattini bassi e asterischi dentro una parola (room_catalog, 2*3) non sono corsivi
const INLINE =
  /\\([\\`*_[\]])|`([^`\n]+)`|\*\*(?=\S)([\s\S]*?\S)\*\*(?!\*)|(?<!\w)__(?=\S)([\s\S]*?\S)__(?!\w)|(?<![\w*])\*(?=[^\s*])([^*]*[^\s*])\*(?![\w*])|(?<!\w)_(?=[^\s_])([^_]*[^\s_])_(?!\w)|\[([^\]\n]+)\]\(([^\s()]+)(?: "[^"\n]*")?\)/g;

const startsBlock = (line: string) => [ITEM, HEADING, FENCE, QUOTE, RULE].some((r) => r.test(line));
const isTable = (lines: string[], i: number) =>
  lines[i].includes("|") && !!lines[i + 1]?.includes("|") && lines[i + 1].includes("--") && /^[\s|:-]+$/.test(lines[i + 1]);
const cells = (row: string) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

/** Solo https; accanto al testo si legge il sito vero, che il testo da solo potrebbe nascondere */
function link(label: string, href: string): ReactNode {
  const text = label.replace(/[*`]/g, "");
  const url = URL.canParse(href) ? new URL(href) : null;
  if (url?.protocol !== "https:") return text;
  // Un'altra scheda: la conversazione vive solo in questa
  return (
    <>
      <a href={url.href} target="_blank" rel="noopener noreferrer">{text}</a>
      {text !== url.hostname && ` (${url.hostname})`}
    </>
  );
}

/** Testo ancora in arrivo: chiude i segni rimasti aperti, così non lampeggiano asterischi e indirizzi a metà */
function settle(text: string): string {
  let t = text.replace(/\[([^[\]\n]*)\]\([^\s()]*$/, "$1").replace(/[\s*_`]+$/, "");
  for (const mark of ["`", "**"]) if (t.split(mark).length % 2 === 0) t += mark;
  return t;
}

function inline(text: string, open = false, depth = 0): ReactNode {
  if (text.length > MAX_INLINE || depth > MAX_DEPTH) return text;
  const t = open ? settle(text) : text;
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of t.matchAll(INLINE)) {
    const [all, escaped, code, strong1, strong2, em1, em2, label, href] = m;
    const strong = strong1 ?? strong2;
    const em = em1 ?? em2;
    out.push(
      t.slice(at, m.index),
      escaped ??
        (code !== undefined ? <code>{code}</code>
          : strong !== undefined ? <strong>{inline(strong, false, depth + 1)}</strong>
            : em !== undefined ? <em>{inline(em, false, depth + 1)}</em>
              : link(label, href)),
    );
    at = m.index + all.length;
  }
  out.push(t.slice(at));
  return out.map((node, i) => <Fragment key={i}>{node}</Fragment>);
}

/** open: l'ultimo blocco sta ancora arrivando */
function blocks(lines: string[], open: boolean, depth = 0): ReactNode[] {
  if (depth > MAX_DEPTH) return [<p key={0}>{lines.join("\n")}</p>];
  const out: ReactNode[] = [];
  const add = (node: ReactNode) => out.push(<Fragment key={out.length}>{node}</Fragment>);
  let i = 0;
  const last = () => open && i >= lines.length;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || RULE.test(line)) {
      i++;
    } else if (FENCE.test(line)) {
      const start = ++i;
      while (i < lines.length && !FENCE.test(lines[i])) i++;
      add(<pre className="gd-pre" tabIndex={0}><code>{lines.slice(start, i).join("\n")}</code></pre>);
      i++;
    } else if (HEADING.test(line)) {
      i++;
      add(<p className="gd-md-title"><strong>{inline(HEADING.exec(line)![1].replace(/[\s#]+$/, ""), last())}</strong></p>);
    } else if (ITEM.test(line)) {
      add(list());
    } else if (isTable(lines, i)) {
      const head = cells(line);
      const rows: string[][] = [];
      for (i += 2; i < lines.length && lines[i].includes("|"); i++) rows.push(cells(lines[i]));
      add(
        <div className="gd-md-table" tabIndex={0}>
          <table>
            <thead><tr>{head.map((c, k) => <th key={k} scope="col">{inline(c)}</th>)}</tr></thead>
            <tbody>{rows.map((r, n) => <tr key={n}>{head.map((_, k) => <td key={k}>{inline(r[k] ?? "", last() && n === rows.length - 1)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
    } else if (QUOTE.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) quoted.push(lines[i++].replace(QUOTE, ""));
      add(<blockquote>{blocks(quoted, last(), depth + 1)}</blockquote>);
    } else {
      const start = i++;
      while (i < lines.length && lines[i].trim() && !startsBlock(lines[i]) && !isTable(lines, i)) i++;
      add(<p>{inline(lines.slice(start, i).join("\n"), last())}</p>);
    }
  }
  return out;

  /** Un elenco: le righe più rientrate appartengono alla voce che le precede */
  function list(): ReactNode {
    const [, space, , number] = ITEM.exec(lines[i])!;
    const items: string[][] = [];
    for (; i < lines.length; i++) {
      const line = lines[i];
      const next = lines[i + 1] ?? "";
      const m = ITEM.exec(line);
      if (m && m[1].length <= space.length + 1) {
        if (!m[3] !== !number) break;
        items.push([m[4]]);
        continue;
      }
      // Riga rientrata, seguito della riga sopra, oppure vuota prima di altro testo dell'elenco
      const belongs = line.trim() ? /^\s/.test(line) || (!!lines[i - 1].trim() && !startsBlock(line)) : /^\s+\S/.test(next) || ITEM.test(next);
      if (!belongs) break;
      items[items.length - 1].push(line.slice(line.startsWith(space) ? space.length : 0));
    }
    const children = items.map((item, n) => {
      const streaming = last() && n === items.length - 1;
      while (item.length > 1 && !item[item.length - 1].trim()) item.pop();
      return <li key={n}>{item.length === 1 ? inline(item[0], streaming) : blocks(item, streaming, depth + 1)}</li>;
    });
    return number ? <ol start={Number(number)}>{children}</ol> : <ul>{children}</ul>;
  }
}

/** memo: scrivere nel campo ridisegna la conversazione, ma non rilegge le risposte già arrivate */
export const Markdown = memo(function Markdown({ text, streaming = false }: { text: string; streaming?: boolean }) {
  if (text.length > MAX_TEXT) return <p>{text}</p>;
  // In arrivo: un segno d'elenco o di titolo senza ancora il suo testo non si mostra
  const shown = streaming ? text.replace(/(^|\n)[ \t]*([-*+#>|]+|\d{1,4}[.)]?)[ \t]*$/, "$1") : text;
  return <>{blocks(shown.replace(/\r\n?/g, "\n").split("\n"), streaming)}</>;
});
