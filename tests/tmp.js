// mkdtempSync for the tests: the folders are deleted when the test file ends, also if a test fails.
import { after } from "node:test";
import * as fs from "node:fs";

const made = [];
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });

export function mkdtempSync(prefix) {
  const d = fs.mkdtempSync(prefix);
  made.push(d);
  return d;
}
