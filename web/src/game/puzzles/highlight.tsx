import type { ReactNode } from "react";

// Evidenziazione JavaScript minimale, fatta a mano: commenti, stringhe, numeri, parole chiave.
// Regex lineari (nessun backtracking annidato) e solo span React, niente HTML grezzo.
const KEYWORDS = new Set([
  "let", "const", "var", "function", "return", "if", "else", "for", "while", "do", "break", "continue",
  "switch", "case", "default", "new", "class", "true", "false", "null", "undefined", "typeof", "of", "in",
  "async", "await", "try", "catch", "throw", "this", "import", "export", "from",
]);
const TOKEN = /(\/\/.*|\/\*.*?\*\/)|("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|`(?:\\.|[^`\\])*`?)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][\w$]*)\b/g;

function tokenize(src: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of src.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push(src.slice(last, at));
    const [txt, com, str, num, word] = m;
    if (com) out.push(<span key={k++} className="pz-tok-com">{txt}</span>);
    else if (str) out.push(<span key={k++} className="pz-tok-str">{txt}</span>);
    else if (num) out.push(<span key={k++} className="pz-tok-num">{txt}</span>);
    else if (word && KEYWORDS.has(word)) out.push(<span key={k++} className="pz-tok-kw">{txt}</span>);
    else out.push(txt);
    last = at + txt.length;
  }
  if (last < src.length) out.push(src.slice(last));
  return out.length ? out : [" "];
}

/** Testo di una riga di codice con la sintassi colorata. */
export function Highlighted({ text }: { text: string }) {
  return <>{tokenize(text)}</>;
}

/** Blocco di codice a sola lettura con numeri di riga. */
export function CodeBlock({ code, label = "Codice" }: { code: string[]; label?: string }) {
  return (
    <pre className="pz-code" aria-label={label}>
      {code.map((l, i) => (
        <div className="pz-line" key={i}>
          <span className="pz-no">{i + 1}</span>
          <span className="pz-src"><Highlighted text={l} /></span>
        </div>
      ))}
    </pre>
  );
}
