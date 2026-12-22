// A misspelled option or an unusable value must be a usage error (2), never a gate that passes without checking it.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const cli = (tool, ...args) => spawnSync("node", [join(ROOT, "bin", tool + ".js"), ...args], { encoding: "utf8" });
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

test("an option that does not exist is a usage error that names it", () => {
  const d = site();
  const llms = config("# Ex\n\n## Pages\n\n- [Home](https://example.com/)\n");
  usageError(/--require-llm\b[^s][\s\S]*usage: ai-readiness/, "ai-readiness", d, "--require-llm");
  usageError(/--min-impac\b[^t][\s\S]*usage: a11y-gate/, "a11y-gate", d, "--min-impac", "minor");
  usageError(/--confg\b[\s\S]*usage: seo-gate/, "seo-gate", d, "--confg", "x.json");
  usageError(/--larg\b[^e][\s\S]*usage: contrast/, "contrast", "#000", "#fff", "--larg");
  usageError(/--sumary\b[\s\S]*usage: llms-txt/, "llms-txt", "generate", d, ...GENERATE, "--sumary=Text");
  usageError(/--strict\b[\s\S]*usage: llms-txt/, "llms-txt", "check", llms, "--strict");
  for (const tool of ["seo-gate", "ai-readiness", "a11y-gate"]) usageError(/--help\b[\s\S]*usage: /, tool, d, "--help");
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
