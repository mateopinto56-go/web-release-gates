import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkImage, checkShare, SHARE_TAGS } from "../lib/share.js";
import { ES, say } from "../link-preview/es/say.js";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const png = (width, height, bytes = 64) => {
  const b = Buffer.alloc(bytes);
  b.write("\x89PNG", 0, "latin1"); b.writeUInt32BE(width, 16); b.writeUInt32BE(height, 20); b.write("IEND", 40, "latin1");
  return new Uint8Array(b);
};

test("the page in Spanish says in Spanish everything that lib/share.js can answer", () => {
  const right = { content: "x", inHead: true, endsAt: 10, asName: false };
  const all = [
    ...checkShare(Object.fromEntries(SHARE_TAGS.map((tag) => [tag, null]))),
    ...checkShare({ "og:title": { ...right, asName: true }, "og:description": { ...right, content: "" }, "og:url": { ...right, inHead: false, endsAt: 400_000 }, "og:image": { ...right, content: '/a "b"\nc.jpg' } }),
    ...[png(200, 100), png(2000, 100), png(400, 300, 700_000), new Uint8Array(), new Uint8Array(80)].flatMap((file) => checkImage(file).problems),
  ].map((p) => p.message);
  const used = new Set(all.map((message) => ES.findIndex(([from]) => from.test(message))));
  assert.ok(!used.has(-1), `not in Spanish: ${all.filter((m) => !ES.some(([from]) => from.test(m)))}`);
  const written = read("lib/share.js").match(/(?:message: |bad\()[`"]/g).length;
  assert.equal(used.size, written, "lib/share.js has an answer that this test does not ask for");
  assert.equal(ES.length, written);
  assert.equal(say('missing <meta property="og:image">'), 'falta <meta property="og:image">');
  assert.equal(say('"/a.jpg" is not a whole address, such as https://example.com/page'), '"/a.jpg" no es una dirección entera, como https://example.com/pagina');
});

test("the page in Spanish says in Spanish what link-preview.js writes by itself", () => {
  const written = [...read("link-preview/link-preview.js").matchAll(/say\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(written.length > 7);
  for (const text of [...written, ...SHARE_TAGS.map((tag) => `FAIL [${tag}]`)]) assert.notEqual(say(text), text);
});
