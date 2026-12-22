#!/usr/bin/env node
// seo-gate DIR [--config gate.json] [--json]
// Checks every HTML page of a built site (head metadata, canonical, one h1, lang, image alt, JSON-LD syntax,
// duplicate titles and descriptions). Exit 0 clean, 1 problems found, 2 usage or read error.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, statSync } from "node:fs";
import { readArgs } from "../lib/args.js";
import { DEFAULTS, checkSite } from "../lib/rules.js";
import { readPages } from "../lib/html.js";

const USAGE = "usage: seo-gate DIR [--config gate.json] [--json]";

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
    cfg = { ...DEFAULTS, ...user, title: { ...DEFAULTS.title, ...(user.title || {}) }, description: { ...DEFAULTS.description, ...(user.description || {}) } };
  }
  const pages = readPages(dir);
  if (pages.length === 0) { console.error("no HTML pages found in " + dir); return 2; }
  const problems = checkSite(pages, cfg);
  if (args.values.json) console.log(JSON.stringify({ pages: pages.length, problems }, null, 2));
  else {
    for (const p of problems) console.log(`FAIL ${p.route} [${p.rule}] ${p.message}`);
    console.log(problems.length ? `${problems.length} problem(s) in ${pages.length} page(s)` : `OK: ${pages.length} page(s) checked`);
  }
  return problems.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(run(process.argv));
