import test from "node:test";
import assert from "node:assert/strict";
import { validate } from "../lib/llms.js";

// https://llmstxt.org: "An H1 with the name of the project or site. This is the only required section"
test("llms.txt: a file with only the H1 is valid", () => {
  assert.deepEqual(validate("# Name\n"), []);
  assert.deepEqual(validate("# Name\n\n> Summary\n\nSome details.\n"), []);
});

test("llms.txt: an optional byte-order mark is accepted, once", () => {
  assert.deepEqual(validate("\ufeff# Name\r\n\r\n## Docs\r\n\r\n- [A](https://example.com/a)\r\n"), []);
  assert.equal(validate("\ufeff\ufeff# Name\n").length, 1);
});

test("llms.txt: a missing H1, a second H1 and a section without links still fail", () => {
  assert.equal(validate("").length, 1);
  assert.equal(validate("> Summary\n").length, 1);
  assert.equal(validate("# A\n\n# B\n").length, 1);
  assert.equal(validate("# A\n\n## Docs\n").length, 1);
});
