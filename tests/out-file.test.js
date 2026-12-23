// llms-txt generate --out must not destroy a page of the site.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, linkSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { mkdtempSync } from "./tmp.js";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const BIN = join(dirname(fileURLToPath(import.meta.url)), "..", "bin", "llms-txt.js");
const PAGE = '<!doctype html><html lang="en"><head><title>Home page</title><meta name="description" content="What it is."></head><body><h1>Hi</h1></body></html>';
function site() {
  const d = mkdtempSync(join(tmpdir(), "gates-out-"));
  mkdirSync(join(d, "dist"));
  writeFileSync(join(d, "dist", "index.html"), PAGE);
  return d;
}
const generate = (cwd, out, ...more) => spawnSync("node", [BIN, "generate", "dist", "--site-url", "https://example.com", "--name", "Ex", ...more, "--out", out], { cwd, encoding: "utf8" });
function refused(d, out, file, content) {
  const r = generate(d, out);
  assert.equal(readFileSync(join(d, file), "utf8"), content, `${out} was replaced`);
  assert.equal(r.status, 2, out + r.stdout); assert.equal(r.stdout, ""); assert.match(r.stderr, /is a page of the site/);
}

test("generate: --out does not replace a page of the site, however it is written", (t) => {
  const d = site(), index = join("dist", "index.html");
  for (const out of [index, "./dist/../dist/index.html", join(d, index)]) refused(d, out, index, PAGE);
  linkSync(join(d, index), join(d, "hard.txt"));
  refused(d, "hard.txt", index, PAGE);
  if (existsSync(join(d, "dist", "INDEX.HTML"))) refused(d, "dist/INDEX.HTML", index, PAGE); // disk that ignores case
  else t.diagnostic("this disk tells INDEX.HTML from index.html");
  // a page with the text of an llms.txt is still a page
  const text = "# Ex\n\n## Pages\n\n- [Home page](https://example.com/)\n";
  writeFileSync(join(d, "dist", "old.html"), text);
  refused(d, "dist/old.html", "dist/old.html", text);
});

test("generate: --out does not replace a page through a symbolic link", (t) => {
  const d = site();
  try { symlinkSync("index.html", join(d, "dist", "llms.txt")); } catch (e) { if (e.code === "EPERM") return t.skip("no permission to create links"); throw e; }
  refused(d, "dist/llms.txt", join("dist", "index.html"), PAGE);
});

test("generate: any other file is replaced, as before", () => {
  const d = site(), out = join(d, "dist", "llms.txt");
  mkdirSync(join(d, "dist", "docs"));
  writeFileSync(join(d, "dist", "docs", "index.html"), PAGE.replace("Home page", "Docs [v2] (new)"));
  for (const more of [[], ["--summary", "One line."], ["--summary", "Two\nlines."], ["--optional", "/docs"]]) {
    for (let i = 0; i < 2; i++) assert.equal(generate(d, "dist/llms.txt", ...more).status, 0, JSON.stringify(more));
  }
  const text = readFileSync(out, "utf8");
  for (const old of ["", "# Ex\n", "old text\n", text + "\nAdded by hand.\n"]) {
    writeFileSync(out, old);
    assert.equal(generate(d, "dist/llms.txt", "--optional", "/docs").status, 0, JSON.stringify(old));
    assert.equal(readFileSync(out, "utf8"), text);
  }
  assert.equal(generate(d, "new.txt").status, 0);
  assert.ok(existsSync(join(d, "new.txt")));
});
