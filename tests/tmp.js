// Helpers for the tests. The folders of mkdtempSync are deleted when the test file ends, also if a test fails.
import { after } from "node:test";
import * as fs from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const made = [];
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });

export function mkdtempSync(prefix) {
  const d = fs.mkdtempSync(prefix);
  made.push(d);
  return d;
}

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const cli = (tool, ...args) => spawnSync("node", [join(ROOT, "bin", tool + ".js"), ...args], { encoding: "utf8" });

export function site(files) {
  const d = mkdtempSync(join(tmpdir(), "gates-"));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(dirname(join(d, name)), { recursive: true });
    fs.writeFileSync(join(d, name), content);
  }
  return d;
}
