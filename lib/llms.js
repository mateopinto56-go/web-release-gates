// llms.txt following the format of https://llmstxt.org (v2.1, November 2026):
//   H1 with the name (the only required part), an optional blockquote summary, an optional "Base URL: https://.../" line, optional free
//   text, then H2 sections: an optional summary paragraph and a list of links "- [name](url): optional notes".
import { notIndexed } from "./rules.js";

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
    if (notIndexed(p) || !p.title) continue;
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
      const item = (title, url) => `- [${title}](${url})${p.description ? ": " + p.description : ""}`;
      const title = p.title.replace(/[\[\]]/g, ""), plain = item(title, base + p.route);
      // a ` or \ in the title, or a ` or a parenthesis in the address, can break the link
      lines.push(address(plain) ? plain : item(title.replace(/[\\`]/g, "\\$&"), (base + p.route).replace(/[()`]/g, (c) => "%" + c.charCodeAt().toString(16))));
    }
    lines.push("");
  }
  return lines.join("\n").replace(/\n+$/, "\n");
}

// One item of a list of links. The name can hold [brackets], and the address (parentheses), one level deep.
const ITEM = /^[-*+] +\[(?:[^[\]\\]|\\.|\[[^[\]]*\])+\]\(((?:[^()\s\\]|\\.|\([^()\s]*\))+)\)\s*(?::[^]*)?$/;
// Markdown reads `code` before links, so a bracket in it does not count.
const address = (line) => ITEM.exec(line.replace(/\\.|(?<!`)(`+)(?!`)[^]*?[^`]\1(?!`)/g, (all, marks) => (marks ? "code" : all)))?.[1];
// The address can be relative. The base is only there to read it: no address is opened. "https:/x" needs its second slash.
const isWeb = (url, base) => /^(?!https?:(?!\/\/))./i.test(url ?? "") && URL.canParse(url, base) && /^https?:$/.test(new URL(url, base).protocol);

export function validate(text) {
  const problems = [];
  let fence = null;
  const all = text.replace(/^\ufeff/, "").split(/\r?\n/); // the byte-order mark is allowed
  // Without the code blocks: a "# comment" in a shell example is not a heading. A block can start in the line of a list item.
  const lines = all.filter((l) => {
    if (fence) {
      const end = /^( *)(`+|~+)\s*$/.exec(l);
      if (end && end[1].length <= fence.indent + 3 && end[2].startsWith(fence.marks)) fence = null;
      return false;
    }
    const open = /^( {0,3}(?:(?:[-*+]|\d{1,9}[.)]) +)*)(`{3,}(?=[^`]*$)|~{3,})/.exec(l);
    if (open) fence = { indent: open[1].length, marks: open[2] };
    return !open || /\S/.test(open[1]);
  });
  if (fence) problems.push("a code block is never closed: the rest of the file is part of it");
  const first = all.find((l) => l.trim());
  if (!first || !/^# \S/.test(first)) problems.push("the first non-empty line must be an H1 (# Name)");
  if (lines.filter((l) => /^# \S/.test(l)).length > 1) problems.push("only one H1 is allowed");
  let sec = null, count = 0;
  const flush = () => { if (sec && count === 0) problems.push(`section "${sec}" has no links`); };
  for (const l of lines) {
    if (/^## \S/.test(l)) { flush(); sec = l.slice(3).trim(); count = 0; }
    else if (sec && /^[-*+] +\S/.test(l) && !/^([-*])( *\1){2,} *$/.test(l)) { // "* * *" is a line across the page
      if (!isWeb(address(l), "https://example.com")) problems.push(`malformed link item in "${sec}": ${l.slice(0, 60)}`);
      else count++;
    } else if (!sec && /^Base URL:/.test(l) && !isWeb(l.slice(9).trim())) problems.push('"Base URL:" needs an absolute http:// or https:// address');
  }
  flush();
  return problems;
}
