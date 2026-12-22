"use client";

import { useMemo, type ReactNode } from "react";

// Matches strings (including object keys when followed by a colon), booleans, null and numbers.
const TOKEN_PATTERN = /("(?:\\u[0-9a-fA-F]{4}|\\[^u]|[^\\"])*"\s*:?|\btrue\b|\bfalse\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

function tokenClass(token: string): string {
  if (token.startsWith('"')) {
    return /:\s*$/.test(token) ? "text-sky-300" : "text-emerald-300";
  }
  if (token === "true" || token === "false") return "text-amber-300";
  if (token === "null") return "text-rose-300";
  return "text-violet-300";
}

/** Pretty-prints JSON and colours its tokens. Falls back to the raw text if parsing fails. */
export function JsonHighlight({ text }: { text: string }) {
  const formatted = useMemo(() => {
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      return text;
    }
  }, [text]);

  const nodes = useMemo(() => {
    const parts: ReactNode[] = [];
    let last = 0;
    let key = 0;
    for (const match of formatted.matchAll(TOKEN_PATTERN)) {
      const index = match.index ?? 0;
      if (index > last) parts.push(formatted.slice(last, index));
      parts.push(
        <span key={key++} className={tokenClass(match[0])}>
          {match[0]}
        </span>,
      );
      last = index + match[0].length;
    }
    if (last < formatted.length) parts.push(formatted.slice(last));
    return parts;
  }, [formatted]);

  return <pre className="whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-slate-300">{nodes}</pre>;
}
