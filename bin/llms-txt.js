#!/usr/bin/env node
// llms-txt generate DIR --site-url URL --name NAME --summary TEXT (or --summary=TEXT) [--optional /prefix]... [--out FILE]
// llms-txt check FILE
// Builds llms.txt (https://llmstxt.org format) from the title and meta description of every built page,
// or validates an existing file against that format. Exit 0 ok, 1 invalid, 2 usage error.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { generate, validate } from "../lib/llms.js";
import { readPages } from "../lib/html.js";

export function run(argv) {
  const [cmd, target, ...rest] = argv.slice(2);
  const opt = (k) => {
    const inline = rest.find((value) => value.startsWith(`${k}=`));
    if (inline !== undefined) return inline.slice(k.length + 1);
    const i = rest.indexOf(k);
    return i >= 0 ? rest[i + 1] : undefined;
  };
  const summaryIndex = rest.findIndex((value) => value === "--summary" || value.startsWith("--summary="));
  const summaryToken = summaryIndex >= 0 ? rest[summaryIndex] : undefined;
  const inlineSummary = summaryToken?.startsWith("--summary=") ? summaryToken.slice("--summary=".length) : undefined;
  const summary = inlineSummary ?? (summaryIndex >= 0 ? rest[summaryIndex + 1] : undefined);
  const recognizedOptions = ["--site-url", "--name", "--summary", "--optional", "--out"];
  const isRecognizedOption = (value) => recognizedOptions.some((option) => value === option || value.startsWith(`${option}=`));
  const missingSummary = summaryIndex >= 0 && (summary === undefined || summary === "" || (inlineSummary === undefined && isRecognizedOption(summary)));
  const all = (k) => rest.flatMap((v, i) => (v === k ? [rest[i + 1]] : []));
  if (cmd === "check" && target && existsSync(target)) {
    const problems = validate(readFileSync(target, "utf8"));
    for (const p of problems) console.log("FAIL " + p);
    console.log(problems.length ? `${problems.length} problem(s)` : "OK: valid llms.txt");
    return problems.length ? 1 : 0;
  }
  if (cmd === "generate" && target && existsSync(target) && opt("--site-url") && opt("--name") && summary !== undefined && !missingSummary) {
    const rawSiteUrl = opt("--site-url");
    let siteUrl;
    if (/^https?:\/\//i.test(rawSiteUrl)) {
      try { siteUrl = new URL(rawSiteUrl); } catch {}
    }
    if (!siteUrl || !["http:", "https:"].includes(siteUrl.protocol) || !siteUrl.hostname) {
      console.error("--site-url must be an absolute http:// or https:// URL");
      return 2;
    }
    const text = generate(readPages(target), { name: opt("--name"), summary, siteUrl: siteUrl.href, optional: all("--optional") });
    const problems = validate(text);
    if (problems.length) {
      for (const problem of problems) {
        const safeProblem = problem.startsWith('section "') && problem.endsWith('" has no links')
          ? "an H2 section has no links"
          : problem.startsWith('malformed link item in "')
            ? "a link item does not match the required format"
            : problem;
        console.error("FAIL " + safeProblem);
      }
      console.error(`${problems.length} problem(s); output was not written`);
      return 1;
    }
    if (opt("--out")) { writeFileSync(opt("--out"), text); console.log("wrote " + opt("--out")); } else process.stdout.write(text);
    return 0;
  }
  console.error("usage: llms-txt generate DIR --site-url URL --name NAME --summary T|--summary=T [--optional /p] [--out F] | llms-txt check FILE");
  return 2;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(run(process.argv));
