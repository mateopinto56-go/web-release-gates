#!/usr/bin/env node
// seo-gate DIR [--config gate.json] [--json]
// Checks every HTML page of a built site (head metadata, canonical, one h1, lang, image alt, JSON-LD syntax,
// duplicate titles and descriptions). Exit 0 clean, 1 problems found, 2 usage or read error.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, statSync } from "node:fs";
import { main, readArgs } from "../lib/args.js";
import { DEFAULTS, checkSite, isNoindex } from "../lib/rules.js";
import { readPages } from "../lib/html.js";

const USAGE = "usage: seo-gate DIR [--config gate.json] [--json]";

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

export function run(argv) {
  const args = readArgs(argv, { config: { type: "string" }, json: { type: "boolean" } }, 1, USAGE);
  if (!args) return 2;
  const [dir] = args.operands;
  if (!dir || !existsSync(dir) || !statSync(dir).isDirectory()) { console.error(USAGE); return 2; }
  let cfg = DEFAULTS;
  if (args.values.config !== undefined) {
    const cfgPath = args.values.config;
    if (!cfgPath) { console.error(USAGE); return 2; }
    let user;
    try {
      user = JSON.parse(readFileSync(cfgPath, "utf8"));
    } catch (e) {
      console.error(`invalid config ${cfgPath}: ${e.message}`);
      return 2;
    }
    if (!user || typeof user !== "object" || Array.isArray(user)) {
      console.error(`invalid config ${cfgPath}: expected a JSON object`);
      return 2;
    }
    try {
      cfg = { ...DEFAULTS, ...user, title: readLimits(user, "title"), description: readLimits(user, "description") };
    } catch (e) {
      console.error(`invalid config ${cfgPath}: ${e.message}`);
      return 2;
    }
    for (const name of unknownNames(user)) console.error(`warning: ${cfgPath}: "${name}" is not a known name, so it is ignored`);
  }
  const pages = readPages(dir);
  if (pages.length === 0) { console.error("no HTML pages found in " + dir); return 2; }
  const problems = checkSite(pages, cfg);
  const skipped = cfg.skipNoindex ? pages.filter((p) => isNoindex(p.robots)).length : 0;
  const checked = pages.length - skipped;
  const note = skipped ? `, ${skipped} skipped (noindex)` : "";
  if (args.values.json) console.log(JSON.stringify({ pages: checked, skipped, problems }, null, 2));
  else {
    for (const p of problems) console.log(`FAIL ${p.route} [${p.rule}] ${p.message}`);
    console.log(problems.length ? `${problems.length} problem(s) in ${checked} page(s)${note}` : `OK: ${checked} page(s) checked${note}`);
  }
  return problems.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(run);
