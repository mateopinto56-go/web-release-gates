import test from "node:test";
import assert from "node:assert/strict";
import { generate, validate } from "../lib/llms.js";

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

// The mock example of https://llmstxt.org/#format, v2.1
const EXAMPLE = `# Title

> Optional description goes here

Base URL: https://example.com/docs/

Optional details go here

### Optional subheading

More guidance goes here

## Section name

Optional short summary of what this section covers.

- [Link title](page.md): Optional link details

## External resources

- [External title](https://other.example/guide.md)
`;

test("llms.txt: the example of the format is valid", () => assert.deepEqual(validate(EXAMPLE), []));

const items = (...list) => validate("# A\n\n## Docs\n\n" + list.join("\n") + "\n");

test("llms.txt: every markdown link to a web address is an item, relative or not", () => {
  for (const item of ["- [A](/guide.md)", "- [A](guide/a.md): Notes", "- [A](../a.md)", "- [A](//cdn.example.com/a.md)", "- [A](HTTPS://example.com/)",
    "- [operator[]](https://example.com/a/)", "- [a \\] b](/a)", "- [`[` command](/a)", "- [it`s](/a)", "- [`` [` ``](/a)", "- [A](/a\\(b)", "- [Set (theory)](https://example.com/wiki/Set_(theory)): Notes",
    "- [A](/a):notes", "- [A](/a) : notes", "* [A](/a)", "+ [A](/a)", "-  [A](/a)  "]) assert.deepEqual(items(item), [], item);
});

test("llms.txt: an item that is not a link to a web address still fails", () => {
  for (const item of ["- text", "- See [A](/a)", "- [A](/a) text without a colon", "- [A]", "- [A]()", "- [](/a)", "- [A](a b.md)", "- [A](/a_(b)",
    "- [A](javascript:alert(1))", "- [A](mailto:a@example.com)", "- [A](https://)", "- [A](https:/example.com/a)", "- [a `b](/a) c`", "* text"]) {
    assert.deepEqual(items("- [Good](/good)", item), [`malformed link item in "Docs": ${item}`], item);
  }
  assert.deepEqual(items("- [Good](/good)", "", "* * *", "- - -"), []); // two lines across the page, not items
});

test("llms.txt: a page with ` or \\ in its title, or with ( in its address, can be listed", () => {
  const list = (title, route, description) => generate([{ title, route, description }], { name: "A", siteUrl: "https://example.com/" });
  for (const page of [["it`s", "/a/", "it`s"], ["C:\\", "/a/"], ["A", "/a(b/"], ["A", "/b)a/"], ["`a", "/a(/", "` b"], ["A", "/`a/", "`"]]) assert.deepEqual(validate(list(...page)), [], page[0]);
  assert.match(list("Use `x`", "/a_(b)/"), /^- \[Use `x`\]\(https:\/\/example\.com\/a_\(b\)\/\)$/m); // left as it is when it can be read
});

test("llms.txt: Base URL needs an absolute web address, above the first H2", () => {
  const withBase = (line) => validate(`# A\n\n${line}\n\n## Docs\n\n- [A](a.md)\n`);
  for (const line of ["Base URL: https://example.com/docs", "Base URL:https://example.com/docs/", "The Base URL: is docs"]) assert.deepEqual(withBase(line), [], line);
  for (const line of ["Base URL: example.com/docs/", "Base URL: /docs/", "Base URL:", "Base URL: https:/example.com/", "Base URL: ftp://example.com/"]) assert.match(withBase(line).join(), /^"Base URL:" needs/, line);
});

test("llms.txt: headings and lists inside a code block are code", () => {
  for (const [open, close] of [["```sh", "```"], ["~~~", "~~~~"], ["````md\n```", "````"], ["1. ```sh", "   ```"], ["- - ~~~", "    ~~~"]]) {
    assert.deepEqual(validate(`# A\n\n${open}\n# install\n## Setup\n- text\n${close}\n\n## Docs\n\n- [A](/a)\n`), [], open);
  }
  assert.deepEqual(validate("# A\n\n```inline``` code\n\n## Docs\n").length, 1);
  assert.match(validate("```\ncode\n```\n\n# A\n").join(), /must be an H1/);
  assert.deepEqual(validate("# A\n\n## Docs\n\n- [A](/a)\n- ```sh\n  # x\n  ```\n"), ['malformed link item in "Docs": - ```sh']);
  assert.match(validate("# A\n\n```\n\n## Docs\n\n- text\n").join(), /never closed/);
});
