// A gate must not say that everything is fine when it did not look at something.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { DEFAULTS } from "../lib/rules.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const cli = (tool, ...args) => spawnSync("node", [join(ROOT, "bin", tool + ".js"), ...args], { encoding: "utf8" });
const page = ({ title = "A good page title here", path = "", head = "" } = {}) =>
  `<!doctype html><html lang="en"><head><title>${title}</title><meta name="description" content="A description that is long enough to pass the minimum length rule${path}."><link rel="canonical" href="https://example.com/${path}">${head}</head><body><h1>Hi</h1></body></html>`;
function site(files) {
  const d = mkdtempSync(join(tmpdir(), "gates-unchecked-"));
  for (const [name, content] of Object.entries(files)) writeFileSync(join(d, name), content);
  return d;
}

test("ai-readiness: a folder with no HTML pages is an error, not a pass", () => {
  const other = { "robots.txt": "User-agent: *\nAllow: /\nSitemap: https://example.com/sitemap.xml\n", "sitemap.xml": "<urlset></urlset>", "llms.txt": "# Ex\n\n## Pages\n\n- [Home](https://example.com/)\n" };
  for (const args of [[site({})], [site(other)], [site(other), "--require-llms"], [site(other), "--json"]]) {
    const r = cli("ai-readiness", ...args);
    assert.equal(r.status, 2, r.stdout); assert.equal(r.stdout, ""); assert.match(r.stderr, /no HTML pages found/);
  }
  assert.equal(cli("ai-readiness", site({ ...other, "index.html": page() })).status, 0);
});

test("seo-gate: pages skipped because of noindex are counted apart", () => {
  const noindex = '<meta name="robots" content="noindex">';
  const all = site({ "index.html": page({ title: "x", head: noindex }) });
  let r = cli("seo-gate", all);
  assert.equal(r.status, 0); assert.equal(r.stdout.trim(), "OK: 0 page(s) checked, 1 skipped (noindex)");
  assert.deepEqual(JSON.parse(cli("seo-gate", all, "--json").stdout), { pages: 0, skipped: 1, problems: [] });
  r = cli("seo-gate", site({ "index.html": page({ title: "x" }), "b.html": page({ title: "x", head: noindex }) }));
  assert.equal(r.status, 1); assert.match(r.stdout, /1 problem\(s\) in 1 page\(s\), 1 skipped \(noindex\)/);
  assert.equal(cli("seo-gate", site({ "index.html": page() })).stdout.trim(), "OK: 1 page(s) checked");
  const cfg = join(site({ "gate.json": '{"skipNoindex": false}' }), "gate.json");
  r = cli("seo-gate", all, "--config", cfg);
  assert.equal(r.status, 1); assert.match(r.stdout, /1 problem\(s\) in 1 page\(s\)$/m);
});

test("seo-gate: a name it does not know in the configuration gives a warning", () => {
  const d = site({ "index.html": page() });
  const run = (value) => cli("seo-gate", d, "--config", join(site({ "gate.json": JSON.stringify(value) }), "gate.json"));
  for (const [value, name] of [[{ titel: { max: 40 } }, "titel"], [{ title: { maxx: 40 } }, "title.maxx"], [{ description: { Min: 1 } }, "description.Min"], [{ requireh1: false }, "requireh1"], [{ toString: 1 }, "toString"]]) {
    const r = run(value);
    assert.equal(r.status, 0, name + r.stdout + r.stderr);
    assert.equal(r.stderr.trim().split("\n").length, 1, r.stderr); assert.ok(r.stderr.includes(`"${name}"`), r.stderr);
  }
  assert.equal(run({ titel: {}, title: { maxx: 1, max: 3 } }).status, 1); // the problems still decide the exit code
  const example = JSON.parse(readFileSync(join(ROOT, "examples", "gate.example.json"), "utf8"));
  for (const value of [DEFAULTS, example, {}, { title: null }]) assert.equal(run(value).stderr, "");
});

test("JSON-LD is read when the type has no quotes", () => {
  for (const type of ["application/ld+json", " application/ld+json", '"application/ld+json; charset=utf-8"', "'application/ld+json'"]) {
    const head = (json) => ({ head: `<script id=a type=${type}>${json}</script>` });
    const bad = site({ "index.html": page(head("{broken")) }), good = site({ "index.html": page(head('{"@context":"https://schema.org","@type":"Thing","name":"x"}')) });
    for (const tool of ["ai-readiness", "seo-gate"]) {
      assert.equal(cli(tool, bad).status, 1, tool + type); assert.equal(cli(tool, good).status, 0, tool + type);
    }
  }
  const glued = site({ "index.html": page({ head: '<script id="a"type="application/ld+json">{broken</script>' }) }); // no space before type: browsers read it
  for (const tool of ["ai-readiness", "seo-gate"]) assert.equal(cli(tool, glued).status, 1, tool);
  const slash = site({ "index.html": page({ head: '<script/type="application/ld+json">{broken</script>' }) }); // a slash also separates attributes
  for (const tool of ["ai-readiness", "seo-gate"]) assert.equal(cli(tool, slash).status, 1, tool);
  const other = site({ "index.html": page({ head: "<script type=application/ld+jsonx>{broken</script><script data-type=application/ld+json>{broken</script>" }) });
  assert.equal(cli("seo-gate", other).status, 0); // not JSON-LD
});
