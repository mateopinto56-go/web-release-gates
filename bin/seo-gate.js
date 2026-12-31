#!/usr/bin/env node
// seo-gate DIR|URL [--config gate.json] [--json]
// Checks every HTML page of a built site, or the one page at a web address (head metadata, canonical, one h1, lang, image alt, JSON-LD syntax,
// duplicate titles and descriptions). Exit 0 clean, 1 problems found, 2 usage or read error.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, statSync } from "node:fs";
import { main, readArgs } from "../lib/args.js";
import { DEFAULTS, checkSite, isNoindex, isNoindexHeader, notIndexed } from "../lib/rules.js";
import { charsetIn, metaCharset, parsePage, readPages } from "../lib/html.js";

const USAGE = "usage: seo-gate DIR|URL [--config gate.json] [--json]";

// Numbers written as text ("65") always worked; anything else that is not a number would switch the limit off.
function readLimits(user, key) {
  const own = user[key] ?? {};
  if (typeof own !== "object" || Array.isArray(own)) throw new Error(`${key} must be an object with min and max`);
  const limits = { ...DEFAULTS[key], ...own };
  for (const k of ["min", "max"]) {
    const n = typeof limits[k] === "string" && limits[k].trim() ? Number(limits[k]) : limits[k];
    if (!Number.isFinite(n)) throw new Error(`${key}.${k} must be a number`);
    limits[k] = n;
  }
  return limits;
}

const unknownNames = (user) => [
  ...Object.keys(user).filter((k) => !Object.hasOwn(DEFAULTS, k)),
  ...["title", "description"].flatMap((key) => Object.keys(user[key] ?? {}).filter((k) => !Object.hasOwn(DEFAULTS[key], k)).map((k) => `${key}.${k}`)),
];

// With its name: some servers turn away a program that does not say which one it is.
export const get = (address) => fetch(address, { signal: AbortSignal.timeout(30_000), headers: { "user-agent": "web-release-gates (+https://github.com/mateopinto56-go/web-release-gates)" } });

// The page that a web address answers, as the server sends it: no script runs.
export async function fetchPage(address) {
  const res = await get(address);
  const type = res.headers.get("content-type") ?? "";
  const reason = res.ok ? !/html/i.test(type) && `it is not an HTML page (${type || "no content type"})` : `the server answered ${res.status}${[401, 402, 403, 429].includes(res.status) ? ". It may turn programs away: give the folder of the site instead" : ""}`;
  if (reason) {
    await res.body?.cancel(); // or an answer that never ends would keep the tool open
    throw new Error(reason);
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  // the character set: the mark at the start of a UTF-16 file, then the header, then the <meta> at the start of the page
  const charset = { fffe: "utf-16le", feff: "utf-16be" }[bytes.toString("hex", 0, 2)] ?? charsetIn(type) ?? metaCharset(bytes.toString("latin1", 0, 1024));
  const page = { route: new URL(res.url).pathname, hidden: isNoindexHeader(res.headers.get("x-robots-tag")), ...parsePage(new TextDecoder(charset).decode(bytes)) };
  if (page.redirects) throw new Error("it only sends the browser to another address. Give that one");
  return page;
}

export async function run(argv) {
  const args = readArgs(argv, { config: { type: "string" }, json: { type: "boolean" } }, 1, USAGE);
  if (!args) return 2;
  const [dir] = args.operands;
  const isAddress = /^https?:\/\//i.test(dir);
  if (!dir) { console.error(USAGE); return 2; }
  if (!isAddress && !(existsSync(dir) && statSync(dir).isDirectory())) {
    console.error(`"${dir}" is not a folder. For a web page, give its whole address, with http:// or https://\n${USAGE}`);
    return 2;
  }
  let cfg = DEFAULTS;
  if (args.values.config !== undefined) {
    const cfgPath = args.values.config;
    if (!cfgPath) { console.error(USAGE); return 2; }
    let user;
    try {
      user = JSON.parse(readFileSync(cfgPath, "utf8"));
      if (!user || typeof user !== "object" || Array.isArray(user)) throw new Error("expected a JSON object");
      cfg = { ...DEFAULTS, ...user, title: readLimits(user, "title"), description: readLimits(user, "description") };
    } catch (e) {
      console.error(`invalid config ${cfgPath}: ${e.message}`);
      return 2;
    }
    for (const name of unknownNames(user)) console.error(`warning: ${cfgPath}: "${name}" is not a known name, so it is ignored`);
  }
  if (isAddress) cfg = { ...cfg, skipNoindex: false }; // who gives an address wants that page checked
  let pages;
  try {
    pages = isAddress ? [await fetchPage(dir)] : readPages(dir);
  } catch (e) {
    if (!isAddress) throw e;
    console.error(`cannot read ${dir}: ${e.cause?.message || e.cause?.code || e.message}`);
    return 2;
  }
  if (pages.length === 0) { console.error("no HTML pages found in " + dir); return 2; }
  const problems = checkSite(pages, cfg);
  const reasons = cfg.skipNoindex ? pages.map(notIndexed).filter(Boolean) : [];
  const skipped = reasons.length;
  const checked = pages.length - skipped;
  const note = skipped ? `, ${skipped} skipped (${[...new Set(reasons)].sort().reverse().join(", ")})` : "";
  // on the error output, so --json stays JSON
  const name = isAddress && ["robots", "googlebot"].find((n) => isNoindex(pages[0][n]));
  const asks = name ? `<meta name="${name}">` : isAddress && pages[0].hidden && "the X-Robots-Tag header";
  if (asks) console.error(`warning: this page asks search engines not to show it: noindex in ${asks}`);
  if (!checked && reasons.includes("noindex")) console.error("warning: no page was checked: they ask search engines not to show them (noindex)");
  if (args.values.json) console.log(JSON.stringify({ pages: checked, skipped, problems }, null, 2));
  else {
    for (const p of problems) console.log(`FAIL ${p.route} [${p.rule}] ${p.message}`);
    console.log(problems.length ? `${problems.length} problem(s) in ${checked} page(s)${note}` : `OK: ${checked} page(s) checked${note}`);
  }
  return problems.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(run, USAGE);
