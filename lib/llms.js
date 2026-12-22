// llms.txt following the format proposed at https://llmstxt.org :
//   H1 with the name (required), a blockquote summary, optional free text, then H2 sections that contain
//   lists of links "- [name](url): optional notes". A section called "Optional" marks secondary links.
import { isNoindex } from "./rules.js";

export function sectionName(route) {
  const first = route.split("/").filter(Boolean)[0];
  if (!first) return "Pages";
  const s = first.replace(/[-_]+/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function generate(pages, { name, summary, siteUrl, optional = [] }) {
  const base = siteUrl.replace(/\/$/, "");
  const groups = new Map();
  for (const p of pages) {
    if (isNoindex(p.robots) || !p.title) continue;
    const isOptional = optional.some((o) => p.route.startsWith(o));
    const sec = isOptional ? "Optional" : sectionName(p.route);
    if (!groups.has(sec)) groups.set(sec, []);
    groups.get(sec).push(p);
  }
  const names = [...groups.keys()].sort((a, b) => (a === "Optional") - (b === "Optional") || (b === "Pages") - (a === "Pages") || a.localeCompare(b));
  const lines = [`# ${name}`, ""];
  if (summary) lines.push(`> ${summary}`, "");
  for (const sec of names) {
    lines.push(`## ${sec}`, "");
    for (const p of groups.get(sec).sort((a, b) => a.route.localeCompare(b.route))) {
      lines.push(`- [${p.title.replace(/[\[\]]/g, "")}](${base}${p.route})${p.description ? ": " + p.description : ""}`);
    }
    lines.push("");
  }
  return lines.join("\n").replace(/\n+$/, "\n");
}

export function validate(text) {
  const problems = [];
  const lines = text.split(/\r?\n/);
  const first = lines.find((l) => l.trim());
  if (!first || !/^# \S/.test(first)) problems.push("the first non-empty line must be an H1 (# Name)");
  if (lines.filter((l) => /^# \S/.test(l)).length > 1) problems.push("only one H1 is allowed");
  if (!lines.some((l) => /^> \S/.test(l))) problems.push("no blockquote summary (> ...) found");
  const h2 = lines.filter((l) => /^## \S/.test(l));
  if (h2.length === 0) problems.push("no H2 sections with link lists found");
  let sec = null, count = 0;
  const flush = () => { if (sec && count === 0) problems.push(`section "${sec}" has no links`); };
  for (const l of lines) {
    if (/^## \S/.test(l)) { flush(); sec = l.slice(3).trim(); count = 0; }
    else if (sec && /^- \S/.test(l)) {
      if (!/^- \[[^\]]+\]\(https?:\/\/[^)\s]+\)(: .+)?$/.test(l)) problems.push(`malformed link item in "${sec}": ${l.slice(0, 60)}`);
      else count++;
    }
  }
  flush();
  return problems;
}
