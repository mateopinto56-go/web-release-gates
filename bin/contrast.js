#!/usr/bin/env node
// contrast FOREGROUND BACKGROUND [--level AA|AAA] [--large]
// WCAG contrast ratio of two colors (#rgb, #rrggbb or rgb(r,g,b)). Exit 0 passes, 1 fails, 2 usage error.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readArgs } from "../lib/args.js";
import { passes } from "../lib/contrast.js";

const USAGE = "usage: contrast FG BG [--level AA|AAA] [--large]";

export function run(argv) {
  const args = readArgs(argv, { level: { type: "string" }, large: { type: "boolean" } }, 2, USAGE);
  if (!args) return 2;
  const { level = "AA", large = false } = args.values;
  const colors = args.operands;
  if (colors.length !== 2 || !["AA", "AAA"].includes(level)) { console.error(USAGE); return 2; }
  try {
    const r = passes(colors[0], colors[1], { level, large });
    console.log(`${r.passed ? "PASS" : "FAIL"} ratio ${r.ratio}:1 (needs ${r.need}:1 for ${level}${large ? " large text" : ""})`);
    return r.passed ? 0 : 1;
  } catch (e) { console.error(e.message); return 2; }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(run(process.argv));
