// Turns HOW-THIS-APP-WORKS.md (the subset of Markdown it uses) into one styled HTML page.
// The Markdown file is the source. Edit it, never the built page.
// Usage: node docs/build-guide-page.mjs <guide.md> <output folder> [--standalone]
// `npm run guide:page` runs it with --standalone into guide-page/, which git ignores.
// Without --standalone the page is for a claude.ai artifact, which draws Mermaid itself.
// With --standalone it is a full HTML file that loads Mermaid, for opening in any browser.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const args = process.argv.slice(2);
const standalone = args.includes("--standalone");
const [src, outDir] = args.filter((arg) => arg !== "--standalone");
if (!src || !outDir) {
  console.error("Usage: node docs/build-guide-page.mjs <guide.md> <output folder> [--standalone]");
  process.exit(1);
}
const md = readFileSync(src, "utf8").replace(/\r\n/g, "\n");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const slug = (s) =>
  s.toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\w\- ]/g, "").trim().replace(/ /g, "-");

function inline(text) {
  const codes = [];
  let s = text.replace(/`([^`]+)`/g, (_, c) => {
    codes.push(`<code>${esc(c)}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  s = esc(s);
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) =>
    href.startsWith("#")
      ? `<a href="${href}">${label}</a>`
      : href.startsWith("http")
        ? `<a href="${href}" target="_blank" rel="noopener">${label}</a>`
        : `<span class="path" title="${esc(href)}">${label}</span>`,
  );
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[Number(i)]);
}

const lines = md.split("\n");
const out = [];
const toc = [];
let title = "";
let meta = "";
let figure = 0;
let i = 0;

while (i < lines.length) {
  const line = lines[i];
  if (!line.trim()) { i++; continue; }

  if (line.startsWith("```")) {
    const lang = line.slice(3).trim();
    const body = [];
    i++;
    while (i < lines.length && !lines[i].startsWith("```")) body.push(lines[i++]);
    i++;
    if (lang === "mermaid") {
      figure++;
      out.push(`<figure class="diagram"><div class="scroll"><pre class="mermaid">${esc(body.join("\n"))}</pre></div></figure>`);
    } else {
      out.push(`<pre class="code"><code>${esc(body.join("\n"))}</code></pre>`);
    }
    continue;
  }

  const h = /^(#{1,3}) (.*)$/.exec(line);
  if (h) {
    const level = h[1].length;
    const text = h[2];
    if (level === 1) { title = text; i++; continue; }
    const id = slug(text);
    toc.push({ level, id, text });
    out.push(`<h${level} id="${id}">${inline(text)}</h${level}>`);
    i++;
    continue;
  }

  if (line.startsWith("|")) {
    const rows = [];
    while (i < lines.length && lines[i].startsWith("|")) rows.push(lines[i++]);
    const cells = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    const head = cells(rows[0]);
    const body = rows.slice(2).map(cells);
    out.push(
      `<div class="scroll table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${body
        .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`)
        .join("")}</tbody></table></div>`,
    );
    continue;
  }

  if (/^- /.test(line) || /^\d+\. /.test(line)) {
    const ordered = /^\d+\. /.test(line);
    const items = [];
    while (i < lines.length && (ordered ? /^\d+\. /.test(lines[i]) : /^- /.test(lines[i]))) {
      items.push(lines[i++].replace(/^(- |\d+\. )/, ""));
    }
    const tag = ordered ? "ol" : "ul";
    out.push(`<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join("")}</${tag}>`);
    continue;
  }

  const para = [];
  while (i < lines.length && lines[i].trim() && !/^(#|```|\||- |\d+\. )/.test(lines[i])) para.push(lines[i++]);
  const html = inline(para.join(" "));
  if (!meta && /^Written on/.test(para[0])) meta = html;
  else out.push(`<p>${html}</p>`);
}

const tocHtml = toc
  .map((t) => `<li class="lvl${t.level}"><a href="#${t.id}">${esc(t.text)}</a></li>`)
  .join("");

const page = `<title>How HomeManager Works</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap">
<style>
/* Layout: a reference doc. Sticky contents rail on wide screens, single column on phones. Palette follows the app's own violet-on-neutral look. */
:root {
  --bg: #fbfbfd;
  --surface: #f2f1f7;
  --fg: #1d1c24;
  --muted: #5f5d6e;
  --line: #e2e0ea;
  --accent: #5b4bd6;
  --code-bg: #eeecf6;
  --warn-bg: #fff4ec;
  --warn-line: #e48a4c;
  --font-body: "Inter", "Noto Sans SC", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, "Cascadia Mono", Consolas, monospace;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg: #18171d; --surface: #222129; --fg: #ecebf2; --muted: #a3a1b3; --line: #33313d;
    --accent: #a99cff; --code-bg: #2a2833; --warn-bg: #2c2119; --warn-line: #d9844a; color-scheme: dark;
  }
}
:root[data-theme="dark"] {
  --bg: #18171d; --surface: #222129; --fg: #ecebf2; --muted: #a3a1b3; --line: #33313d;
  --accent: #a99cff; --code-bg: #2a2833; --warn-bg: #2c2119; --warn-line: #d9844a; color-scheme: dark;
}
* { box-sizing: border-box; }
body { background: var(--bg); color: var(--fg); font-family: var(--font-body); font-size: 15px; line-height: 1.6; }
.page {
  max-width: 1180px; margin: 0 auto; display: grid; grid-template-columns: 1fr; gap: 40px;
  padding-block: 40px 80px;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
}
@media (min-width: 1000px) { .page { grid-template-columns: 230px minmax(0, 1fr); } }
nav.toc { display: none; }
@media (min-width: 1000px) {
  nav.toc { display: block; position: sticky; top: calc(24px + env(safe-area-inset-top, 0px)); align-self: start; max-height: calc(100vh - 48px); overflow-y: auto; font-size: 13px; }
}
nav.toc .label { font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); margin: 0 0 10px; font-weight: 600; }
nav.toc ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
nav.toc a { display: block; padding: 4px 10px; border-radius: 6px; color: var(--muted); text-decoration: none; }
nav.toc a:hover, nav.toc a:focus-visible { background: var(--surface); color: var(--fg); }
nav.toc .lvl3 a { padding-left: 24px; font-size: 12.5px; }
article { min-width: 0; max-width: 760px; }
header.doc { margin-bottom: 32px; padding-bottom: 24px; border-bottom: 1px solid var(--line); }
header.doc .kicker { font-family: var(--font-mono); font-size: 12px; color: var(--accent); letter-spacing: 0.04em; margin: 0 0 10px; }
h1 { font-size: 2.1rem; line-height: 1.15; letter-spacing: -0.025em; margin: 0 0 12px; text-wrap: balance; }
header.doc .meta { color: var(--muted); font-size: 13.5px; margin: 0; }
h2 { font-size: 1.45rem; letter-spacing: -0.015em; line-height: 1.25; margin: 56px 0 14px; text-wrap: balance; scroll-margin-top: 24px; }
h3 { font-size: 1.1rem; margin: 36px 0 10px; scroll-margin-top: 24px; }
h2 + p, h3 + p { margin-top: 0; }
p { margin: 0 0 14px; }
ul, ol { margin: 0 0 16px; padding-left: 22px; display: grid; gap: 6px; }
a { color: var(--accent); text-underline-offset: 2px; }
a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 3px; }
code { font-family: var(--font-mono); font-size: 0.86em; background: var(--code-bg); padding: 1px 5px; border-radius: 4px; overflow-wrap: anywhere; }
.path { font-family: var(--font-mono); font-size: 0.86em; color: var(--accent); overflow-wrap: anywhere; }
.path code { background: none; padding: 0; color: inherit; font-size: 1em; }
.scroll { overflow-x: auto; max-width: 100%; }
.table-wrap { margin: 4px 0 20px; border: 1px solid var(--line); border-radius: 10px; }
table { border-collapse: collapse; width: 100%; font-size: 13.5px; font-variant-numeric: tabular-nums; }
th, td { text-align: left; vertical-align: top; padding: 9px 12px; border-bottom: 1px solid var(--line); min-width: 120px; }
th { background: var(--surface); font-weight: 600; font-size: 12.5px; }
tbody tr:last-child td { border-bottom: 0; }
figure.diagram { margin: 8px 0 24px; padding: 16px; background: var(--surface); border-radius: 10px; }
figure.diagram pre.mermaid { margin: 0; display: flex; justify-content: center; background: none; }
#the-short-version + p { font-size: 16.5px; }
#the-short-version + p + p + p + ol { background: var(--warn-bg); border-left: 3px solid var(--warn-line); padding: 14px 16px 14px 36px; border-radius: 0 8px 8px 0; }
#security-model + p + .table-wrap { border-color: var(--warn-line); }
@media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }
</style>
<div class="page">
  <nav class="toc" aria-label="Contents">
    <p class="label">Contents</p>
    <ul>${tocHtml}</ul>
  </nav>
  <article>
    <header class="doc">
      <p class="kicker">HomeManager · code reviewer guide</p>
      <h1>${esc(title)}</h1>
      <p class="meta">${meta}</p>
    </header>
    ${out.join("\n    ")}
  </article>
</div>
`;

const html = standalone
  ? `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body { margin: 0; }</style>
</head>
<body>
${page}
<script src="https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js"></script>
<script>
  mermaid.initialize({
    startOnLoad: true,
    theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "default",
  });
</script>
</body>
</html>
`
  : page;

mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/how-homemanager-works.html`, html);
console.log(`wrote ${outDir}/how-homemanager-works.html: ${toc.length} headings, ${figure} diagrams, ${html.length} chars${standalone ? ", standalone" : ""}`);
