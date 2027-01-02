#!/usr/bin/env node
// llms-txt generate DIR --site-url URL --name NAME [--summary TEXT] [--optional /prefix]... [--out FILE]
// llms-txt check FILE [--json]
// Options also accept --option=VALUE, which is how to pass a value that is itself the name of an option.
// Builds llms.txt (https://llmstxt.org format) from the title and meta description of the built pages (the README says which ones are left out),
// or validates an existing file against that format. Exit 0 ok, 1 invalid, 2 usage, read or write error.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { main } from "../lib/args.js";
import { generate, validate } from "../lib/llms.js";
import { readPages } from "../lib/html.js";

const USAGE = "usage: llms-txt generate DIR --site-url URL --name NAME [--summary TEXT] [--optional /prefix]... [--out FILE] | llms-txt check FILE [--json]";

// The files are compared, not their names: --out can be a link, a relative path or the same name in capitals.
function isPage(out, pages) {
  const file = statSync(out, { bigint: true, throwIfNoEntry: false });
  return Boolean(file) && pages.some((p) => { const s = statSync(p.file, { bigint: true }); return s.dev === file.dev && s.ino === file.ino; });
}

export function run(argv) {
  const [cmd, target, ...rest] = argv.slice(2);
  const recognizedOptions = new Set(["--site-url", "--name", "--summary", "--optional", "--out"]);
  const options = new Map();
  const optional = [];
  let invalidOptions = false;
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i];
    const equals = token.indexOf("=");
    const key = equals > 0 ? token.slice(0, equals) : token;
    if (cmd === "check" && key === "--json" && equals < 0) {
      options.set(key, true);
      continue;
    }
    if (cmd === "check" || !recognizedOptions.has(key)) {
      console.error(`unexpected argument ${JSON.stringify(token)}\n${USAGE}`);
      return 2;
    }
    let value;
    if (equals > 0) {
      value = token.slice(equals + 1);
    } else {
      const next = rest[i + 1];
      const nextKey = next?.includes("=") ? next.slice(0, next.indexOf("=")) : next;
      // --out accepts any single FILE token, including a filename that resembles an option.
      // Other value options reject a missing operand when the next token is another option.
      if (next === undefined || (key !== "--name" && key !== "--out" && recognizedOptions.has(nextKey))) {
        invalidOptions = true;
        continue;
      }
      value = next;
      i++;
    }
    if (value === "") invalidOptions = true;
    if (key === "--optional") optional.push(value);
    // Keep the first value for singleton options; in particular, the first --out
    // remains the destination instead of silently redirecting a successful write.
    else if (!options.has(key)) options.set(key, value);
  }
  const opt = (key) => options.get(key);
  if (cmd === "check" && target && existsSync(target)) {
    const problems = validate(readFileSync(target, "utf8"));
    if (options.has("--json")) {
      console.log(JSON.stringify({ problems }, null, 2));
    } else {
      for (const p of problems) console.log("FAIL " + p);
      if (problems.some((p) => p.startsWith("malformed"))) console.log('Under an H2, a list item is "- [name](address)" or "- [name](address): notes". Lists of notes go above the first H2.');
      console.log(problems.length ? `${problems.length} problem(s)` : "OK: valid llms.txt");
    }
    return problems.length ? 1 : 0;
  }
  if (cmd === "generate" && target && existsSync(target) && !invalidOptions && opt("--site-url") && opt("--name")) {
    const rawSiteUrl = opt("--site-url");
    if (!/^https?:\/\//i.test(rawSiteUrl) || !URL.canParse(rawSiteUrl)) {
      console.error("--site-url must be an absolute http:// or https:// URL");
      return 2;
    }
    const siteUrl = new URL(rawSiteUrl).href;
    const pages = readPages(target);
    const text = generate(pages, { name: opt("--name"), summary: opt("--summary"), siteUrl, optional });
    const problems = validate(text);
    // valid in the format, but here it means that no page could be listed
    if (!/^## \S/m.test(text)) problems.push("no H2 sections with link lists found");
    if (problems.length) {
      const malformed = (problem) => problem.startsWith('malformed link item in "');
      // each page checked on its own, to name the ones that cause a problem (the route only: no page content)
      const badRoutes = pages.filter((p) => validate(generate([p], { name: "page", siteUrl, optional })).some(malformed)).map((p) => p.route);
      for (const problem of problems) {
        const safeProblem = problem.startsWith('section "') && problem.endsWith('" has no links')
          ? "an H2 section has no links"
          : malformed(problem)
            ? "a link item does not match the required format" + (badRoutes.length ? ": page " + JSON.stringify(badRoutes.shift()) : "")
            : problem;
        console.error("FAIL " + safeProblem);
      }
      console.error(`${problems.length} problem(s); output was not written`);
      return 1;
    }
    if (opt("--out") && isPage(opt("--out"), pages)) {
      console.error(`${opt("--out")} is a page of the site: nothing was written. Choose another name for --out`);
      return 2;
    }
    if (opt("--out")) { writeFileSync(opt("--out"), text); console.log("wrote " + opt("--out")); } else process.stdout.write(text);
    return 0;
  }
  console.error(USAGE);
  return 2;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(run, USAGE);
