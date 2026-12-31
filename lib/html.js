// Tiny HTML helpers for the checks that only need the <head> and a few tags.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parse } from "parse5";

export function walkHtml(dir) {
  const out = [];
  const visit = (d) => {
    for (const name of readdirSync(d)) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      const p = join(d, name);
      if (statSync(p).isDirectory()) visit(p);
      else if (/\.html?$/i.test(name)) out.push(p);
    }
  };
  visit(dir);
  return out.sort();
}

export function routeOf(dir, file) {
  let r = "/" + relative(dir, file).split(sep).join("/");
  r = r.replace(/(^|\/)index\.html?$/i, "$1");
  return r.length > 1 ? r.replace(/\.html?$/i, "") : r;
}

const HTML = "http://www.w3.org/1999/xhtml";
const clean = (s) => s.replace(/\s+/g, " ").trim();
const textOf = (node) => node.childNodes.map((n) => n.value ?? "").join("");

// an attribute without a value (<img alt>) is the empty string, as in HTML; null means that it is not there
function attr(node, name) {
  const a = node.attrs.find((x) => x.name === name);
  return a ? clean(a.value) : null;
}

// The content of a <meta http-equiv="refresh"> that sends the browser to another address at once: a time of 0, a separator and an
// address. The standard drops the decimals of the time. "0; url=" has no address, so it only reloads the page.
const INSTANT = /^(?:0+|0*\.[\d.]*)(?:\s*[;,]|\s(?!\s*[;,]))\s*(?:url\s*=\s*|(?!url\s*=))["']?[^\s"']/i;

// parse5 still drops most tags inside a <select>, and current browsers keep them. So every <select> is read under another
// name of the same length. It repeats until none is left: a <template> inside a <select> can hold another one.
function elements(html) {
  const out = [];
  const stack = [parse(html, { sourceCodeLocationInfo: true })];
  while (stack.length) {
    const node = stack.pop();
    if (node.tagName) out.push(node);
    // in document order, <template> contents included
    for (const child of ((node.content ?? node).childNodes ?? []).toReversed()) stack.push(Object.assign(child, { inert: node.inert || Boolean(node.content) }));
  }
  const names = out.filter((n) => n.tagName === "select").flatMap(({ sourceCodeLocation: at }) => (at.endTag ? [at.startTag.startOffset + 1, at.endTag.startOffset + 2] : [at.startTag.startOffset + 1]));
  // The text of a <noscript> ends at its closing tag, so a "<!--" left open there hides nothing after it. Then it is read as markup.
  if (!names.length) return out.flatMap((n) => (n.tagName === "noscript" && n.namespaceURI === HTML ? [n, ...elements(textOf(n)).map((m) => Object.assign(m, { inert: true }))] : [n]));
  let renamed = "", last = 0;
  for (const i of names.sort((a, b) => a - b)) { renamed += html.slice(last, i) + "s-lect"; last = i + "select".length; }
  return elements(renamed + html.slice(last));
}

// parse5 follows the HTML standard (jsdom uses it too), so comments, quoted attributes, optional quotes, character
// references and the text of <script>, <title> or <textarea> are read as the standard says.
// The markup inside a <noscript> counts too.
export function parsePage(html) {
  const all = elements(html);
  const tags = (name) => all.filter((n) => n.tagName === name);
  const title = tags("title").find((n) => n.namespaceURI === HTML); // an SVG has its own <title>
  const metas = tags("meta");
  const meta = (key, by = "name") => {
    const m = metas.find((x) => (attr(x, by) || "").toLowerCase() === key);
    return m ? attr(m, "content") : null;
  };
  // a page can have several: a plugin adds its own next to the one of the theme, and search engines add up what they forbid
  const every = (key) => metas.filter((x) => (attr(x, "name") || "").toLowerCase() === key).map((x) => attr(x, "content") ?? "").join(",") || null;
  // the four tags that make the picture and the title of a shared link
  const share = (tag) => {
    const by = (key) => metas.find((x) => !x.inert && (attr(x, key) || "").toLowerCase() === tag);
    const m = by("property") ?? by("name");
    if (!m) return null;
    let up = m.parentNode;
    while (up && up.tagName !== "head") up = up.parentNode;
    return { content: attr(m, "content"), inHead: Boolean(up), endsAt: new TextEncoder().encode(html.slice(0, m.sourceCodeLocation.endOffset)).length, asName: !by("property") };
  };
  return {
    share: Object.fromEntries(["og:title", "og:description", "og:url", "og:image"].map((tag) => [tag, share(tag)])),
    title: title ? clean(textOf(title)) : null,
    description: meta("description"),
    robots: every("robots"),
    googlebot: every("googlebot"),
    redirects: metas.some((m) => !m.inert && (attr(m, "http-equiv") || "").toLowerCase() === "refresh" && INSTANT.test(attr(m, "content") || "")),
    canonicals: tags("link").filter((l) => (attr(l, "rel") || "").toLowerCase().split(/\s+/).includes("canonical")).map((l) => attr(l, "href")),
    jsonld: tags("script").filter((s) => /^application\/ld\+json(?=[\s;]|$)/i.test(attr(s, "type") || "")).map((s) => textOf(s).trim()),
    h1: tags("h1").length,
    lang: attr(tags("html")[0], "lang"),
    imagesWithoutAlt: tags("img").filter((i) => attr(i, "alt") === null && (attr(i, "role") || "") !== "presentation").length,
  };
}

export const charsetIn = (contentType) => /charset\s*=\s*["']?([\w-]+)/i.exec(contentType ?? "")?.[1];

// The character set that the page says it is in: the first <meta> that gives one.
export function metaCharset(html) {
  for (const m of elements(html)) {
    if (m.tagName !== "meta" || m.inert) continue;
    const found = /[\w-]+/.exec(attr(m, "charset") ?? "")?.[0] || ((attr(m, "http-equiv") || "").toLowerCase() === "content-type" && charsetIn(attr(m, "content")));
    if (found) return found;
  }
}

export function readPages(dir) {
  return walkHtml(dir).map((f) => ({ file: f, route: routeOf(dir, f), ...parsePage(readFileSync(f, "utf8")) }));
}
