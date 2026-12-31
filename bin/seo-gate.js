#!/usr/bin/env node
// seo-gate DIR|URL [--site [--max N]] [--config gate.json] [--json]
// Checks every HTML page of a built site, the one page at a web address or, with --site, all the pages in the sitemap of that site (head metadata, canonical, one h1, lang, image alt, JSON-LD syntax,
// duplicate titles and descriptions). Exit 0 clean, 1 problems found, 2 usage or read error.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, statSync } from "node:fs";
import { main, readArgs } from "../lib/args.js";
import { DEFAULTS, checkSite, isNoindex, notIndexed } from "../lib/rules.js";
import { readPages } from "../lib/html.js";
import { fetchPage, fetchSite } from "../lib/site.js";

const USAGE = "usage: seo-gate DIR|URL [--site [--max N]] [--config gate.json] [--json]";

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

export async function run(argv) {
  const args = readArgs(argv, { site: { type: "boolean" }, max: { type: "string" }, config: { type: "string" }, json: { type: "boolean" } }, 1, USAGE);
  if (!args) return 2;
  const [dir] = args.operands;
  const isAddress = /^https?:\/\//i.test(dir);
  if (!dir) { console.error(USAGE); return 2; }
  if (!isAddress && !(existsSync(dir) && statSync(dir).isDirectory())) {
    console.error(`"${dir}" is not a folder. For a web page, give its whole address, with http:// or https://\n${USAGE}`);
    return 2;
  }
  const { site, max = "200" } = args.values;
  if ((site && !isAddress) || (args.values.max !== undefined && !site) || !/^[1-9]\d{0,5}$/.test(max)) {
    console.error(`${site && !isAddress ? "--site is for a web address: a folder is always checked whole" : "--max is the most pages that --site reads, a number from 1"}\n${USAGE}`);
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
  const onePage = isAddress && !site;
  if (onePage) cfg = { ...cfg, skipNoindex: false }; // who gives an address wants that page checked
  let pages, others = 0, ofSitemap = [], more = false;
  try {
    if (site) ({ pages, others, problems: ofSitemap, more } = await fetchSite(dir, Number(max)));
    else pages = onePage ? [await fetchPage(dir)] : readPages(dir);
  } catch (e) {
    if (!isAddress) throw e;
    console.error(`cannot read ${dir}: ${e.cause?.message || e.cause?.code || e.message}`);
    return 2;
  }
  if (pages.length === 0 && !site) { console.error("no HTML pages found in " + dir); return 2; }
  const problems = [...ofSitemap, ...checkSite(pages, cfg)];
  const reasons = [...(cfg.skipNoindex ? pages.map(notIndexed).filter(Boolean) : []), ...Array(others).fill("not HTML")];
  const skipped = reasons.length;
  const checked = pages.length + others - skipped;
  const note = skipped ? `, ${skipped} skipped (${[...new Set(reasons)].sort().reverse().join(", ")})` : "";
  // on the error output, so --json stays JSON
  const name = onePage && ["robots", "googlebot"].find((n) => isNoindex(pages[0][n]));
  const asks = name ? `<meta name="${name}">` : onePage && pages[0].hidden && "the X-Robots-Tag header";
  if (asks) console.error(`warning: this page asks search engines not to show it: noindex in ${asks}`);
  if (!checked && reasons.includes("noindex")) console.error("warning: no page was checked: they ask search engines not to show them (noindex)");
  if (more) console.error(`warning: the sitemap has more than ${max} pages, and only the first ${max} were read. --max gives another number`);
  if (args.values.json) console.log(JSON.stringify({ pages: checked, skipped, problems }, null, 2));
  else {
    for (const p of problems) console.log(`FAIL ${p.route} [${p.rule}] ${p.message}`);
    console.log(problems.length ? `${problems.length} problem(s) in ${checked} page(s)${note}` : `OK: ${checked} page(s) checked${note}`);
  }
  return problems.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(run, USAGE);
