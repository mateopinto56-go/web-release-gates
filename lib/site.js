// Pages that are already published: the one at a web address, or all those that the sitemap of its site lists.
import { gunzipSync } from "node:zlib";
import { isSitemap, parseRobots } from "./ai.js";
import { charsetIn, metaCharset, parsePage } from "./html.js";
import { isNoindexHeader } from "./rules.js";

// With its name: some servers turn away a program that does not say which one it is.
export const get = (address) => fetch(address, { signal: AbortSignal.timeout(30_000), headers: { "user-agent": "web-release-gates (+https://github.com/mateopinto56-go/web-release-gates)" } });

// The page that a web address answers, as the server sends it: no script runs.
export async function fetchPage(address) {
  const res = await get(address);
  const type = res.headers.get("content-type") ?? "";
  const reason = res.ok ? !/html/i.test(type) && `it is not an HTML page (${type || "no content type"})` : `the server answered ${res.status}${[401, 402, 403, 429].includes(res.status) ? ". It may turn programs away: give the folder of the site instead" : ""}`;
  if (reason) {
    await res.body?.cancel(); // or an answer that never ends would keep the tool open
    throw Object.assign(new Error(reason), { status: res.status });
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  // the character set: the mark at the start of a UTF-16 file, then the header, then the <meta> at the start of the page
  const charset = { fffe: "utf-16le", feff: "utf-16be" }[bytes.toString("hex", 0, 2)] ?? charsetIn(type) ?? metaCharset(bytes.toString("latin1", 0, 1024));
  const page = { url: res.url, route: new URL(res.url).pathname, hidden: isNoindexHeader(res.headers.get("x-robots-tag")), ...parsePage(new TextDecoder(charset).decode(bytes)) };
  if (page.redirects) throw Object.assign(new Error("it only sends the browser to another address. Give that one"), { page });
  return page;
}

// The addresses in a sitemap or in an index of sitemaps. <image:loc> is not a page: the name has the prefix of the root, which is almost always none, or no prefix.
// A comment leaves a space, so that what is on its two sides does not join.
const SITEMAP = /<([\w.-]+:)?(urlset|sitemapindex)[\s>]/;
const ENTITIES = { amp: "&", "#38": "&", "#038": "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", "#039": "'" };
const listed = (xml, prefix = "") => [...xml.replace(/<!--[\s\S]*?-->/g, " ").matchAll(new RegExp(`<(?:${prefix})?loc>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))\\s*</(?:${prefix})?loc>`, "g"))]
  .map(([, raw, text]) => (raw ?? text.replace(/&(#?\w+);/g, (all, name) => ENTITIES[name] ?? all)).trim()).filter((a) => URL.canParse(a) && /^https?:/i.test(a)).map((a) => new URL(a));

// The text of a file of the site, or null. It is asked for in the site that is being checked, and then where its address says: the copy at
// http://localhost:3000 has a robots.txt that names the sitemap of the published site.
async function read(address, origin, isGood) {
  for (const a of new Set([origin + address.pathname + address.search, address.href])) {
    try {
      const res = await get(a);
      if (!res.ok) { await res.body?.cancel(); continue; }
      const bytes = Buffer.from(await res.arrayBuffer());
      const text = (bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes, { maxOutputLength: 60e6 }) : bytes).toString();
      if (isGood(text)) return text;
    } catch { /* it does not answer, or it is cut short: the next address, or null */ }
  }
  return null;
}

// Four at a time, and the answers in the order of the list.
export async function inFours(list, ask) {
  const answers = [], turns = list.entries();
  await Promise.all(Array.from({ length: 4 }, async () => { for (const [i, item] of turns) answers[i] = await ask(item); }));
  return answers;
}

// { pages, others, problems } of the site at an address. others: how many are not HTML, such as a PDF.
export async function fetchSite(address, max) {
  const home = new URL((await fetchPage(address)).url), { origin } = home;
  // With https://example.com, which can send you to /en/, it is the sitemap of the whole site and not the one of that language.
  const atRoot = new URL("/sitemap.xml", home), beside = new URL(address).pathname === "/" ? atRoot : new URL("sitemap.xml", home);
  const named = parseRobots((await read(new URL("/robots.txt", home), origin, (text) => !/^\s*</.test(text))) ?? "").sitemaps.filter((s) => URL.canParse(s, home)).map((s) => new URL(s, home));
  // A site below a path, as in https://example.com/docs/, can have its own.
  const starts = beside.href !== atRoot.href && (await read(beside, origin, isSitemap)) ? [beside] : named.length ? named : [atRoot];
  const problems = [], found = [], empty = [], sitemaps = new Map(starts.map((s) => [s.href, s]));
  let tries = 0;
  for (const s of sitemaps.values()) {
    if (new Set(found.filter((a) => a.host === home.host).map(String)).size > max) break;
    if (++tries > 500) { console.error("warning: the site has more than 500 sitemaps, and only the first 500 were read"); break; }
    const xml = await read(s, origin, isSitemap);
    if (xml === null) { problems.push({ route: s.pathname, rule: "sitemap", message: "it cannot be read, or it is not a sitemap" }); continue; }
    const [, prefix, kind] = SITEMAP.exec(xml) ?? [];
    if (!kind) { console.error(`warning: ${s.pathname} is a feed, RSS or Atom, and its pages were not read`); continue; }
    const inside = listed(xml, prefix);
    if (!inside.length) empty.push(s.pathname);
    for (const a of inside) kind === "sitemapindex" ? sitemaps.set(a.href, a) : found.push(a);
  }
  if (!found.length) throw new Error(`no page found in its sitemap: ${problems.length ? problems.map((p) => `${p.route} cannot be read, or it is not a sitemap`).join(", ") : `${starts.map(String).join(", ")} gave none`}. Give the folder of the site instead`);
  for (const p of empty) console.error(`warning: no address was found in ${p}`);
  // A test copy lists the addresses of the published site: the same paths are read in the copy.
  const host = found.some((a) => a.host === home.host) ? home.host : found[0].host;
  const all = [...new Set(found.filter((a) => a.host === host).map((a) => (host === home.host ? a.href : origin + a.pathname + a.search)))];
  const away = new Set(found.filter((a) => a.host !== host).map(String)).size;
  if (away) console.error(`warning: ${away} ${away === 1 ? "address" : "addresses"} of other sites in the sitemap ${away === 1 ? "was" : "were"} not read`);
  if (all.length > max) console.error(`warning: the sitemap has more than ${max} pages, and only the first ${max} were read. --max gives another number`);
  const answers = await inFours(all.slice(0, max), async (a) => [a, await fetchPage(a).catch((e) => e)]);

  const pages = new Map();
  let others = 0;
  for (const [a, answer] of answers) {
    const page = answer.page ?? answer;
    if (answer.status === 429) throw new Error("the server answered 429: it asks for fewer requests. Give the folder of the site instead");
    if (answer.status === 200) others++;
    else if (page instanceof Error) problems.push({ route: a.replace(/^https?:\/\/[^/]+/, ""), rule: "sitemap", message: `the sitemap lists this page, but ${answer.status ? `the server answered ${answer.status}` : `it cannot be read: ${answer.cause?.message || answer.cause?.code || answer.message}`}` });
    else {
      const { host: at, pathname, search } = new URL(page.url);
      // two addresses that end in the same page are one; a page of another site is not checked
      pages.set(page.url, { ...page, route: pathname + search, robots: page.hidden ? "noindex" : page.robots, redirects: page.redirects || at !== home.host });
    }
  }
  if (!problems.length && ![...pages.values()].some((p) => !p.redirects)) throw new Error("no address in its sitemap opens a page of this site. Give the folder of the site instead");
  return { pages: [...pages.values()], others, problems };
}
