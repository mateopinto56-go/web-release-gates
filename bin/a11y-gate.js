#!/usr/bin/env node
// a11y-gate DIR [--min-impact serious|critical|moderate|minor] [--json]
// a11y-gate --self-test
// Runs axe-core (in jsdom) on every HTML page of a built site and fails on violations at or above --min-impact
// (serious unless you say otherwise).
// --self-test checks that the gate itself works: a page with seeded defects MUST fail (exit 0 if it does).
// Exit 0 passed, 1 violations found, 2 usage or setup error. Mechanical help only: it does not replace manual review.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync } from "node:fs";
import { main, readArgs } from "../lib/args.js";
// html.js goes before axe.js: on Node 20.19.0, jsdom cannot require() parse5 while its import is still pending
import { readPages } from "../lib/html.js";
import { audit, BROKEN_PAGE, IMPACT } from "../lib/axe.js";

const USAGE = "usage: a11y-gate DIR [--min-impact serious|critical|moderate|minor] [--json] | a11y-gate --self-test";

export async function run(argv) {
  const args = readArgs(argv, { "min-impact": { type: "string" }, json: { type: "boolean" }, "self-test": { type: "boolean" } }, 1, USAGE);
  if (!args) return 2;
  const [dir] = args.operands;
  if (args.values["self-test"]) {
    if (dir) { console.error("--self-test does not check a folder\n" + USAGE); return 2; }
    const v = await audit(BROKEN_PAGE, { minImpact: "serious" });
    console.log(v.length ? `self-test OK: seeded defects detected (${v.map((x) => x.id).join(", ")})` : "self-test FAILED: the broken page passed");
    return v.length ? 0 : 1;
  }
  const minImpact = (args.values["min-impact"] ?? "serious").toLowerCase();
  if (!dir || !existsSync(dir) || !IMPACT.includes(minImpact)) { console.error(USAGE); return 2; }
  const pages = readPages(dir);
  if (!pages.length) { console.error("no HTML pages found in " + dir); return 2; }
  const report = [];
  for (const p of pages) report.push({ route: p.route, violations: await audit(readFileSync(p.file, "utf8"), { minImpact }) });
  const bad = report.filter((r) => r.violations.length);
  if (args.values.json) console.log(JSON.stringify({ pages: pages.length, report: bad }, null, 2));
  else {
    for (const r of bad) for (const v of r.violations) console.log(`FAIL ${r.route} [${v.id}] ${v.impact}: ${v.help} (${v.nodes} node(s))`);
    console.log(bad.length ? `${bad.length} page(s) with violations` : `OK: ${pages.length} page(s) without ${minImpact}+ violations`);
  }
  return bad.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(run, USAGE);
