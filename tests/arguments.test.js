// A misspelled option or an unusable value must be a usage error (2), never a gate that passes without checking it.
import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { ROOT, cli, mkdtempSync } from "./tmp.js";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const tmp = () => mkdtempSync(join(tmpdir(), "gates-args-"));

const html = (title) => `<!doctype html><html lang="en"><head><title>${title}</title><meta name="description" content="A description that is long enough to pass the default minimum length rule."><link rel="canonical" href="https://example.com/"></head><body><h1>Hi</h1></body></html>`;
function site(title = "A good page title here") {
  const d = tmp();
  writeFileSync(join(d, "index.html"), html(title));
  return d;
}
function config(value) {
  const f = join(tmp(), "gate.json");
  writeFileSync(f, typeof value === "string" ? value : JSON.stringify(value));
  return f;
}
function usageError(message, tool, ...args) {
  const r = cli(tool, ...args);
  const label = `${tool} ${args.join(" ")}: ${r.stdout}${r.stderr}`;
  assert.equal(r.status, 2, label);
  assert.equal(r.stdout, "", label);
  assert.match(r.stderr, message, label);
  assert.doesNotMatch(r.stderr, /\n\s+at /, label);
}

const GENERATE = ["--site-url", "https://example.com", "--name", "Example"];

test("llms-txt check --json returns problems and preserves exit codes", () => {
  const invalidFile = config("# Ex\n\n## Pages\n\n- [Home](https://example.com/)\n- broken\n");
  const invalid = cli("llms-txt", "check", invalidFile, "--json");
  assert.equal(invalid.status, 1, invalid.stderr);
  assert.equal(invalid.stderr, "");
  const invalidResult = JSON.parse(invalid.stdout);
  assert.equal(invalidResult.problems.length, 1);
  assert.match(invalidResult.problems[0], /^malformed link item in "Pages":/);

  const validFile = config("# Ex\n\n## Pages\n\n- [Home](https://example.com/)\n");
  const valid = cli("llms-txt", "check", validFile, "--json");
  assert.equal(valid.status, 0, valid.stderr);
  assert.equal(valid.stderr, "");
  assert.deepEqual(JSON.parse(valid.stdout), { problems: [] });
});


test("an option that does not exist is a usage error that names it", () => {
  const d = site();
  const llms = config("# Ex\n\n## Pages\n\n- [Home](https://example.com/)\n");
  usageError(/--require-llm\b[^s][\s\S]*usage: ai-readiness/, "ai-readiness", d, "--require-llm");
  usageError(/--min-impac\b[^t][\s\S]*usage: a11y-gate/, "a11y-gate", d, "--min-impac", "minor");
  usageError(/--confg\b[\s\S]*usage: seo-gate/, "seo-gate", d, "--confg", "x.json");
  usageError(/--larg\b[^e][\s\S]*usage: contrast/, "contrast", "#000", "#fff", "--larg");
  usageError(/--sumary\b[\s\S]*usage: llms-txt/, "llms-txt", "generate", d, ...GENERATE, "--sumary=Text");
  usageError(/--strict\b[\s\S]*usage: llms-txt/, "llms-txt", "check", llms, "--strict");
  usageError(/"--json"[\s\S]*usage: llms-txt/, "llms-txt", "generate", d, ...GENERATE, "--json");
  for (const tool of ["seo-gate", "ai-readiness", "a11y-gate"]) usageError(/--help\b[\s\S]*usage: /, tool, d, "--help");
});

test("--help alone prints the usage, and does not turn a check into a pass", () => {
  for (const tool of ["seo-gate", "ai-readiness", "a11y-gate", "llms-txt", "contrast"]) for (const ask of ["--help", "-h"]) {
    const r = cli(tool, ask);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(`^usage: ${tool} [\\s\\S]*Exit codes: 0 `));
    assert.equal(r.stderr, "");
    usageError(/usage: /, tool, "dist", ask);
  }
});

test("an argument that would not be checked is a usage error", () => {
  const d = site();
  const llms = config("# Ex\n\n## Pages\n\n- [Home](https://example.com/)\n");
  usageError(/"require-llms"/, "ai-readiness", d, "require-llms");
  usageError(/"other"/, "seo-gate", d, "other");
  usageError(/"other"/, "a11y-gate", d, "other");
  usageError(/usage: a11y-gate/, "a11y-gate", d, "--self-test");
  usageError(/"Site"/, "llms-txt", "generate", d, "--site-url", "https://example.com", "--name", "My", "Site");
  usageError(/"other\.txt"/, "llms-txt", "check", llms, "other.txt");
});

test("--option=VALUE is read, not ignored", () => {
  const d = site();
  assert.equal(cli("a11y-gate", d, "--min-impact=moderate").status, 1);
  assert.equal(cli("seo-gate", d, "--config=" + config({ title: { max: 16 } })).status, 1);
  assert.match(cli("ai-readiness", d, "--json").stdout, /"findings"/);
  assert.match(cli("contrast", "#767676", "#fff", "--level=AAA").stdout, /^FAIL .* for AAA/);
});

test("a repeated option keeps its first value", () => {
  const d = site();
  assert.equal(cli("a11y-gate", d, "--min-impact", "moderate", "--min-impact", "critical").status, 1);
  assert.equal(cli("a11y-gate", d, "--min-impact", "critical", "--min-impact", "moderate").status, 0);
});

test("a path that cannot be read or written exits with 2, without a stack trace", () => {
  const d = site();
  const file = join(d, "index.html");
  usageError(/index\.html/, "a11y-gate", file);
  usageError(/index\.html/, "llms-txt", "generate", file, ...GENERATE);
  usageError(/directory/, "llms-txt", "check", d);
  usageError(/no-such-folder/, "llms-txt", "generate", d, ...GENERATE, "--out", join(d, "no-such-folder", "llms.txt"));
  const odd = site();
  mkdirSync(join(odd, "robots.txt"));
  usageError(/directory/, "ai-readiness", odd);
});

for (const key of ["title", "description"]) {
  for (const limit of ["min", "max"]) {
    test(`seo-gate: ${key}.${limit} that is not a number is a usage error`, () => {
      const d = site();
      for (const value of ["abc", "65 letters", "", " ", {}, [65], true, null]) {
        usageError(new RegExp(`invalid config .*${key}\\.${limit} must be a number`), "seo-gate", d, "--config", config({ [key]: { [limit]: value } }));
      }
      usageError(/must be a number/, "seo-gate", d, "--config", config(`{"${key}":{"${limit}":1e999}}`));
    });
  }
}

test("seo-gate: title and description must be objects in the configuration", () => {
  const d = site();
  for (const value of [65, "abc", [15, 65]]) {
    usageError(/title must be an object/, "seo-gate", d, "--config", config({ title: value }));
    usageError(/description must be an object/, "seo-gate", d, "--config", config({ description: value }));
  }
});

test("seo-gate: limits that already worked keep working", () => {
  const long = site("x".repeat(80));
  assert.equal(cli("seo-gate", long).status, 1);
  for (const max of [80, "80", " 80 ", 80.5]) assert.equal(cli("seo-gate", long, "--config", config({ title: { max } })).status, 0, String(max));
  assert.equal(cli("seo-gate", long, "--config", config({ title: { max: "79" } })).status, 1);
  assert.equal(cli("seo-gate", site(), "--config", config({ title: { min: 0 }, description: null })).status, 0);
});

test("both READMEs show the usage of every tool as the tool prints it", () => {
  for (const file of ["README.md", "README.es.md"]) {
    const readme = readFileSync(join(ROOT, file), "utf8");
    for (const tool of ["seo-gate", "llms-txt", "ai-readiness", "a11y-gate", "contrast"]) {
      const usage = cli(tool).stderr.trim().split("\n").at(-1);
      assert.match(usage, /^usage: /);
      for (const form of usage.slice("usage: ".length).split(" | ")) assert.ok(readme.includes("\n" + form + "\n"), `${file} lacks: ${form}`);
    }
  }
});

test("importing a tool does not run it", () => {
  for (const tool of ["seo-gate", "llms-txt", "ai-readiness", "a11y-gate", "contrast"]) {
    const code = `const { run } = await import(${JSON.stringify(pathToFileURL(join(ROOT, "bin", tool + ".js")))}); console.log(typeof run);`;
    const r = spawnSync("node", ["--input-type=module", "-e", code], { encoding: "utf8" });
    assert.deepEqual([r.status, r.stdout, r.stderr], [0, "function\n", ""], tool);
  }
});
