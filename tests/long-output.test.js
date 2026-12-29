// On macOS a program that ends with process.exit() loses what is still on its way through a pipe; on Linux it does not.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { join } from "node:path";
import { ROOT, site } from "./tmp.js";

const folder = "a-folder-with-a-long-name-".repeat(6);
const bigSite = () => site(Object.fromEntries(Array.from({ length: 1500 }, (_, i) => [`${folder}/p${i}.html`, "<title>Hi</title>"])));

test("an output of more than 64 KB reaches a slow reader whole", async () => {
  const child = spawn("node", [join(ROOT, "bin", "seo-gate.js"), bigSite(), "--json"]);
  const closed = new Promise((r) => child.on("close", r));
  await new Promise((r) => setTimeout(r, 1500)); // nobody reads yet
  let out = "";
  child.stdout.setEncoding("utf8").on("data", (s) => { out += s; });
  const code = await closed;
  assert.ok(out.length > 100_000, `only ${out.length} characters`);
  assert.equal(JSON.parse(out).pages, 1500);
  assert.equal(code, 1);
});

test("a reader that stops early causes no error message", { skip: process.platform === "win32" }, () => {
  const run = (tool, ...args) => spawnSync("sh", ["-c", 'node "$@" | head -1', "sh", join(ROOT, "bin", tool), ...args], { encoding: "utf8" });
  const seo = run("seo-gate.js", bigSite());
  assert.match(seo.stdout, /^FAIL /);
  assert.equal(seo.stderr, "");
  const llms = run("llms-txt.js", "generate", bigSite(), "--site-url", "https://example.com", "--name", "Big");
  assert.equal(llms.stdout, "# Big\n");
  assert.equal(llms.stderr, "");
});
