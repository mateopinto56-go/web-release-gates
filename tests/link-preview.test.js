import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, mkdtempSync } from "./tmp.js";
import { checkImage, imageSize } from "../lib/share.js";

const run = (...args) => new Promise((done) => {
  const p = spawn(process.execPath, [join(ROOT, "bin/link-preview.js"), ...args]);
  let out = "";
  for (const s of [p.stdout, p.stderr]) s.on("data", (d) => { out += d; });
  p.on("close", (code) => done({ code, out }));
});
const tmp = () => mkdtempSync(join(tmpdir(), "wrg-"));
const png = (w, h, bytes = 100) => {
  const b = Buffer.alloc(bytes);
  b.write("\x89PNG\r\n\x1a\n", "latin1"); b.writeUInt32BE(13, 8); b.write("IHDR", 12); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); b.write("IEND", bytes - 8);
  return b;
};
const tags = (over = {}) => Object.entries({ "og:title": "A", "og:description": "B", "og:url": "https://site.test/docs/", "og:image": "https://site.test/docs/og.png", ...over })
  .map(([k, v]) => (v === null ? "" : `<meta property="${k}" content="${v}">`)).join("");
const page = (head, body = "") => `<!doctype html><html lang="en"><head><title>A</title>${head}</head><body>${body}</body></html>`;
const site = (html, files = {}) => {
  const dir = tmp();
  writeFileSync(join(dir, "index.html"), html);
  for (const [name, data] of Object.entries(files)) { mkdirSync(join(dir, name, ".."), { recursive: true }); writeFileSync(join(dir, name), data); }
  return dir;
};

test("a page with the four tags and a good picture passes, below a path too", async () => {
  const r = await run(site(page(tags()), { "og.png": png(1200, 630) }));
  assert.deepEqual([r.code, r.out], [0, "OK: 1 page(s) checked\n"]);
});

for (const [name, head, body, files, says] of [
  ["a missing tag", tags({ "og:url": null }), "", { "og.png": png(1200, 630) }, '[og:url] missing <meta property="og:url">'],
  ["an empty tag", tags({ "og:title": "" }), "", { "og.png": png(1200, 630) }, "[og:title] it is there, but empty"],
  ["name= instead of property=", tags({ "og:title": null }) + '<meta name="og:title" content="A">', "", { "og.png": png(1200, 630) }, '[og:title] written as name="og:title"'],
  ["a tag in the body", tags({ "og:title": null }), '<p>x</p><meta property="og:title" content="A">', { "og.png": png(1200, 630) }, "[og:title] it is outside <head>"],
  ["tags after the first 300 KB", `<style>${"a{}".repeat(100_000)}</style>${tags()}`, "", { "og.png": png(1200, 630) }, "[og:image] it comes 301 KB into the page: WhatsApp reads the first 300 KB"],
  ["a relative address", tags({ "og:image": "/og.png" }), "", { "og.png": png(1200, 630) }, '"/og.png" is not a whole address'],
  ["og:url without a whole address", tags({ "og:url": "/docs/" }) + '<link rel="canonical" href="https://site.test/docs/">', "", { "og.png": png(1200, 630) }, '[og:url] "/docs/" is not a whole address'],
  ["a broken og:url", tags({ "og:url": "https://[x" }), "", { "og.png": png(1200, 630) }, '[og:url] "https://[x" is not a whole address'],
  ["a broken og:image", tags({ "og:image": "https://[x" }), "", {}, '[og:image] "https://[x" is not a whole address'],
  ["an empty file", tags(), "", { "og.png": "" }, "[og:image] the picture is an empty file"],
  ["a text with the name of a picture", tags(), "", { "og.png": "hello" }, "[og:image] the file is not a picture, or it is cut short"],
  ["a picture cut short", tags(), "", { "og.png": png(1200, 630).subarray(0, 18) }, "[og:image] the file is not a picture, or it is cut short"],
  ["a picture with its size but without its end", tags(), "", { "og.png": png(1200, 630).subarray(0, 60) }, "[og:image] the file is not a picture, or it is cut short"],
  ["a WebP cut short", tags(), "", { "og.png": readFileSync(join(ROOT, "docs/seo-gate.webp")).subarray(0, 5000) }, "[og:image] the file is not a picture, or it is cut short"],
  ["a JPEG cut short", tags(), "", { "og.png": Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 2, 0x76, 4, 0xb0, 1, 1, 0x11, 0, 0xff, 0xda, 0, 8, 1, 2, 3]) }, "[og:image] the file is not a picture, or it is cut short"],
  ["a picture outside the folder", tags({ "og:image": "https://site.test/docs/..%2f..%2fetc%2fhosts" }), "", {}, "is not in the folder"],
  ["a picture that is not in the folder", tags(), "", {}, '"https://site.test/docs/og.png" is not in the folder'],
  ["a heavy picture", tags(), "", { "og.png": png(1200, 630, 600_000) }, "the picture weighs 600 KB: it must be under 600 KB"],
  ["a narrow picture", tags(), "", { "og.png": png(299, 299) }, "the picture is 299 pixels wide"],
  ["a very wide picture", tags(), "", { "og.png": png(1201, 300) }, "at most 4 times as wide"],
]) test(`fails on ${name}`, async () => {
  const r = await run(site(page(head, body), files));
  assert.equal(r.code, 1); assert.ok(r.out.includes(says), r.out);
});

test("finds the picture when the address of the page is written in another way", async () => {
  const dir = site(page(tags({ "og:url": "https://site.test/docs" })), { "og.png": png(1200, 630), "mañana y café.png": png(1200, 630) });
  const add = (file, url, image = "og.png") => {
    mkdirSync(join(dir, file, ".."), { recursive: true });
    writeFileSync(join(dir, file), page(tags({ "og:url": `https://site.test/docs/${url}`, "og:image": `https://site.test/docs/${image}` })));
  };
  add("about.html", "about/"); add("old.htm", "old.htm"); add("panadería.html", "panader%C3%ADa.html"); add("mi pagina.html", "mi%20pagina.html");
  add("blog/index.html", "blog"); add("blog/one.html", "blog/one", "ma%C3%B1ana%20y%20caf%C3%A9.png"); add("two/index.html", "two/index.html");
  const r = await run(dir);
  assert.deepEqual([r.code, r.out], [0, "OK: 8 page(s) checked\n"]);
});

test("a home page that is a copy of /en/ and gives its address", async () => {
  const dir = site(page(tags({ "og:url": "https://site.test/en/", "og:image": "https://site.test/en/og.png" })), { "en/og.png": png(1200, 630) });
  const r = await run(dir);
  assert.deepEqual([r.code, r.out], [0, "OK: 1 page(s) checked\n"]);
});

test("whole pictures made by other programs are not taken for cut ones", () => {
  assert.deepEqual(checkImage(readFileSync(join(ROOT, "docs/seo-gate.webp"))).problems.filter((p) => /cut short/.test(p.message)), []);
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, 2, 0x76, 4, 0xb0, 1, 1, 0x11, 0, 0xff, 0xda, 0, 8, 1, 2, 3, 0xff, 0xd9]);
  assert.deepEqual(checkImage(jpeg), { problems: [], measured: true });
  // A photo from a camera: a small JPEG, whole, inside its first segment.
  const camera = Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0, 13, 0xff, 0xd8, 0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9, ...jpeg.subarray(2)]);
  assert.deepEqual(checkImage(camera), { problems: [], measured: true });
  for (const end of [30, camera.length - 2]) assert.match(checkImage(camera.subarray(0, end)).problems[0]?.message ?? "", /cut short/, `cut at ${end}`);
  // The length of a segment takes two bytes: this one has 300.
  const long = Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 1, 44, ...Array(298).fill(0), ...jpeg.subarray(2)]);
  assert.deepEqual(checkImage(long), { problems: [], measured: true });
});

test("a page whose og:url is another page's address: the picture is not measured, and that is said", async () => {
  const dir = site(page(tags()), { "og.png": png(1200, 630) });
  writeFileSync(join(dir, "about.html"), page(tags({ "og:image": "https://site.test/docs/none.png" })));
  const r = await run(dir);
  assert.deepEqual([r.code, r.out], [0, "OK: 2 page(s) checked, 1 picture(s) that may be on another site not measured: check them with their page's address\n"]);
});

test("SVG, AVIF and BMP: the size is not read, and that is said", async () => {
  for (const data of ['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>', Buffer.from("\0\0\0\x20ftypavif", "latin1"), Buffer.from("BM\x46\0\0\0\0\0\0\0\x36\0", "latin1")]) {
    const r = await run(site(page(tags()), { "og.png": data }));
    assert.deepEqual([r.code, r.out], [0, "OK: 1 page(s) checked, 1 picture(s) with a size that this tool does not read, such as SVG or AVIF\n"]);
  }
});

test("a picture on another site is named, not judged", async () => {
  const r = await run(site(page(tags({ "og:image": "https://cdn.test/og.png" }))), "--json");
  assert.deepEqual([r.code, JSON.parse(r.out)], [0, { pages: 1, notMeasured: ["https://cdn.test/og.png"], problems: [] }]);
});

test("the 404 page is not shared, so it is not checked", async () => {
  const r = await run(site(page(tags()), { "og.png": png(1200, 630), "404.html": page("") }));
  assert.equal(r.out, "OK: 1 page(s) checked\n");
});

test("an address: the picture is downloaded and measured", async (t) => {
  const server = createServer((q, s) => {
    const own = `http://${q.headers.host}`;
    // some servers turn away a program that does not say its name
    if (!q.headers["user-agent"].startsWith("web-release-gates ")) { s.statusCode = 403; return s.end("no"); }
    if (q.url === "/og.png") { s.setHeader("content-type", "image/png"); return s.end(png(1200, 630)); }
    if (q.url === "/gone.png") { s.statusCode = 404; return s.end("no"); }
    s.setHeader("content-type", "text/html");
    s.end(q.url === "/text" ? page(tags({ "og:image": `${own}/` })) : page(tags({ "og:image": own + (q.url === "/bad" ? "/gone.png" : "/og.png") })));
  });
  await new Promise((r) => { server.listen(0, "127.0.0.1", r); });
  t.after(() => server.close());
  const at = `http://127.0.0.1:${server.address().port}`;
  const [good, bad, text] = await Promise.all([run(`${at}/`), run(`${at}/bad`), run(`${at}/text`)]);
  assert.equal(good.code, 0, good.out);
  assert.equal(bad.code, 1); assert.match(bad.out, /the server answered 404/);
  assert.equal(text.code, 1); assert.match(text.out, /does not answer with a picture \(text\/html\)/);
});

test("no argument, a folder that is not there, a folder without pages: exit 2", async () => {
  const all = await Promise.all([run(), run("nowhere"), run(tmp())]);
  assert.deepEqual(all.map((r) => r.code), [2, 2, 2]);
});

test("reads the size of the four formats, and nothing from a file cut short", () => {
  const bytes = (...b) => Uint8Array.from(b);
  assert.deepEqual(imageSize(png(7, 9)), { width: 7, height: 9 });
  assert.deepEqual(imageSize(bytes(...Buffer.from("GIF89a"), 7, 0, 9, 0)), { width: 7, height: 9 });
  assert.deepEqual(imageSize(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xff, 0xc2, 0, 11, 8, 0, 9, 0, 7, 3)), { width: 7, height: 9 });
  const riff = (kind, ...rest) => bytes(...Buffer.from(`RIFF\0\0\0\0WEBP${kind}\0\0\0\0`), ...rest);
  assert.deepEqual(imageSize(riff("VP8X", 0, 0, 0, 0, 6, 0, 0, 8, 0, 0)), { width: 7, height: 9 });
  assert.deepEqual(imageSize(riff("VP8L", 0x2f, 6, 0, 2, 0)), { width: 7, height: 9 });
  assert.deepEqual(imageSize(riff("VP8 ", 0, 0, 0, 0x9d, 1, 0x2a, 7, 0, 9, 0)), { width: 7, height: 9 });
  assert.equal(imageSize(png(7, 9).subarray(0, 18)), null);
  assert.equal(imageSize(bytes(0xff, 0xd8, 0xff, 0xe0)), null);
  // the repository's own pictures, made by other programs
  assert.ok(imageSize(readFileSync(join(ROOT, "docs/seo-gate.webp"))).width > 100);
  assert.ok(imageSize(readFileSync(join(ROOT, "docs/demo.gif"))).width > 100);
});
