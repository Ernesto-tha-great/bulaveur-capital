"use client";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Renders report markdown as publication-grade prose: anchored headings (so the
 * table of contents can deep-link), [n] citation markers lifted into superscript
 * chips, and tables that scroll on narrow screens. Reading styles live in the
 * `.prose` scope in globals.css.
 */

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[*_`~]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export interface TocEntry {
  depth: 2 | 3;
  text: string;
  id: string;
}

/** Pull H2/H3 headings (outside code fences) into a table of contents. */
export function extractToc(markdown: string): TocEntry[] {
  const out: TocEntry[] = [];
  let inFence = false;
  for (const line of markdown.split("\n")) {
    if (/^\s*```/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    const m = /^(#{2,3})\s+(.+?)\s*#*$/.exec(line);
    if (!m) continue;
    const text = m[2].replace(/[*_`]/g, "").trim();
    out.push({ depth: m[1].length as 2 | 3, text, id: slugify(text) });
  }
  return out;
}

/** Remove a single leading `# Title` (the reader renders the title itself). */
export function stripLeadingH1(markdown: string): string {
  return markdown.replace(/^\s*#\s+.*(?:\r?\n)+/, "");
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function nodeText(node: any): string {
  if (!node?.children) return "";
  return node.children
    .map((c: any) => (c.type === "text" ? c.value : c.tagName ? nodeText(c) : ""))
    .join("");
}

/** Lift `[12]` / `[3, 4]` citation markers into <sup class="cite"> chips. */
function rehypeCitations() {
  const CITE = /\[\d+(?:\s*,\s*\d+)*\]/g;
  const SKIP = new Set(["a", "code", "pre", "sup", "h1", "h2", "h3", "h4"]);
  const walk = (node: any) => {
    if (!node.children) return;
    const out: any[] = [];
    for (const child of node.children) {
      if (child.type === "text" && /\[\d/.test(child.value)) {
        const val: string = child.value;
        let last = 0;
        let m: RegExpExecArray | null;
        CITE.lastIndex = 0;
        while ((m = CITE.exec(val))) {
          if (m.index > last) out.push({ type: "text", value: val.slice(last, m.index) });
          out.push({
            type: "element",
            tagName: "sup",
            properties: { className: ["cite"] },
            children: [{ type: "text", value: m[0].replace(/\s+/g, "") }],
          });
          last = m.index + m[0].length;
        }
        if (last < val.length) out.push({ type: "text", value: val.slice(last) });
        if (last === 0) out.push(child);
      } else {
        if (child.type === "element" && !SKIP.has(child.tagName)) walk(child);
        out.push(child);
      }
    }
    node.children = out;
  };
  return (tree: any) => walk(tree);
}

export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeCitations]}
        components={{
          h2: ({ node, children }) => <h2 id={slugify(nodeText(node))}>{children}</h2>,
          h3: ({ node, children }) => <h3 id={slugify(nodeText(node))}>{children}</h3>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>
          ),
          table: ({ children }) => <div className="table-wrap"><table>{children}</table></div>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
