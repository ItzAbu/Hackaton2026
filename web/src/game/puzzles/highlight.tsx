import type { ReactNode } from "react";
import { tr } from "../text";

// Evidenziazione sintassi minimale, fatta a mano, valida per i linguaggi comuni:
// commenti, stringhe, numeri, parole chiave. Regex lineari (nessun backtracking annidato),
// solo span React, niente HTML grezzo.

export const LANGUAGE_NAMES: Record<string, string> = {
  python: "Python", javascript: "JavaScript", typescript: "TypeScript", java: "Java", csharp: "C#",
  cpp: "C++", c: "C", go: "Go", rust: "Rust", php: "PHP", kotlin: "Kotlin", swift: "Swift",
  ruby: "Ruby", dart: "Dart", scala: "Scala",
};

/** Nome leggibile del linguaggio da `data.language` (lettura tollerante: il campo può mancare). */
export function languageOf(data: unknown): string | null {
  const id = (data as { language?: unknown } | null | undefined)?.language;
  if (typeof id !== "string" || !id) return null;
  return LANGUAGE_NAMES[id.toLowerCase()] ?? null;
}

const KEYWORDS = new Set([
  // comuni
  "if", "else", "elif", "for", "foreach", "while", "do", "break", "continue", "return", "switch", "case",
  "default", "try", "catch", "finally", "throw", "throws", "raise", "except", "new", "class", "struct",
  "enum", "interface", "trait", "impl", "extends", "implements", "import", "export", "from", "package",
  "using", "namespace", "include", "require", "use", "mod", "pub", "static", "const", "final", "let",
  "var", "val", "mut", "def", "fn", "fun", "func", "function", "lambda", "end", "then", "begin",
  "public", "private", "protected", "internal", "abstract", "override", "virtual", "async", "await",
  "yield", "in", "of", "is", "as", "not", "and", "or", "with", "pass", "del", "global", "match", "when",
  "where", "typeof", "instanceof", "sizeof", "delete", "void", "int", "long", "short", "float", "double",
  "char", "bool", "boolean", "string", "String", "Int", "Float", "Double", "Bool", "byte", "unsigned",
  "true", "false", "True", "False", "null", "nil", "None", "undefined", "NULL", "this", "self", "super",
  "echo", "print", "println", "defer", "go", "chan", "select", "range", "type", "object", "data", "open",
  "guard", "extension", "protocol", "init", "readonly", "get", "set", "lateinit", "companion", "sealed",
]);

type Style = { hash: boolean; slash: boolean; dash: boolean };

function styleOf(language: string | null): Style {
  const l = (language ?? "").toLowerCase();
  if (l === "python" || l === "ruby") return { hash: true, slash: false, dash: false };
  if (l === "php") return { hash: true, slash: true, dash: false };
  if (l === "lua" || l === "sql" || l === "haskell") return { hash: false, slash: false, dash: true };
  if (l === "") return { hash: true, slash: true, dash: false }; // sconosciuto: accetta // e #
  return { hash: false, slash: true, dash: false };
}

const STR = String.raw`("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|` + "`(?:\\\\.|[^`\\\\])*`?)";
const TAIL = String.raw`|${STR}|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][\w$]*)\b`;
const cache = new Map<string, RegExp>();

function tokenRe(st: Style): RegExp {
  const key = `${+st.hash}${+st.slash}${+st.dash}`;
  let re = cache.get(key);
  if (!re) {
    const parts: string[] = [];
    if (st.slash) parts.push(String.raw`\/\/.*`, String.raw`\/\*.*?\*\/`);
    if (st.hash) parts.push(String.raw`#.*`);
    if (st.dash) parts.push(String.raw`--.*`);
    // se non ci sono commenti il gruppo resta vuoto ma valido: (?!)
    const com = parts.length ? parts.join("|") : "(?!)";
    re = new RegExp(`(${com})${TAIL}`, "g");
    cache.set(key, re);
  }
  return re;
}

function tokenize(src: string, language: string | null): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of src.matchAll(tokenRe(styleOf(language)))) {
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
export function Highlighted({ text, language = null }: { text: string; language?: string | null }) {
  return <>{tokenize(text, language)}</>;
}

/** Etichetta del linguaggio sopra un blocco di codice. */
export function LangLabel({ language }: { language: string | null }) {
  if (!language) return null;
  return <p className="pz-lang">{language}</p>;
}

/** Blocco di codice a sola lettura con numeri di riga. */
export function CodeBlock({ code, label = tr("Codice"), language = null }: { code: string[]; label?: string; language?: string | null }) {
  return (
    <div>
      <LangLabel language={language} />
      <pre className="pz-code" aria-label={label}>
        {code.map((l, i) => (
          <div className="pz-line" key={i}>
            <span className="pz-no">{i + 1}</span>
            <span className="pz-src"><Highlighted text={l} language={language} /></span>
          </div>
        ))}
      </pre>
    </div>
  );
}
