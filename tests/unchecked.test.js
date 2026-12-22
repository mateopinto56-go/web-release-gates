// A gate must not say that everything is fine when it did not look at something.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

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
