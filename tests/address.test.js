// seo-gate with a web address instead of a folder: it checks that one page, from any folder.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT, cli, mkdtempSync } from "./tmp.js";

const file = (name) => readFileSync(join(ROOT, "examples", name, "index.html"));
// 20 characters read as it says, and 10, too short, read as UTF-8
const accents = (head) => Buffer.from(`<html lang="es"><head>${head}<title>${"Ã±".repeat(10)}</title></head><h1>x</h1></html>`, "latin1");
const PAGES = {
  "/": [200, "text/html", file("before")],
  "/good": [200, "text/html; charset=utf-8", file("after")],
  "/moved": [301, "", "", { location: "/shop/" }],
  "/shop/": [200, "text/html", file("before")],
  "/header": [200, "text/html; charset=iso-8859-1", accents("")],
  "/meta": [200, "text/html", accents('<meta charset="iso-8859-1">')],
  "/script": [200, "text/html", accents('<!-- <meta charset="utf-8"> --><!--><script charset="utf-8" src="a.js"></script><meta charset="iso-8859-1"><!-- end -->')],
  "/quoted": [200, "text/html", accents('<meta name="a" content="<!-- charset=utf-8 -->"><meta name="b" content="charset=utf-8"><meta name="c" content="<!-- > -->" charset="iso-8859-1">')],
  "/http-equiv": [200, "text/html", accents('<meta name="a" content="text/html; charset=utf-8"><meta http-equiv="Content-Type" content="text/html; charset=iso-8859-1">')],
  "/slash": [200, "text/html", accents('<meta charset=iso-8859-1/>')],
  "/utf16": [200, "text/html", Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(file("after").toString(), "utf16le")])],
  "/text": [200, "text/html; charset=utf-8", "Hello World"],
  "/shop/404": [200, "text/html", file("before")],
  "/noindex": [200, "text/html", file("before").toString().replace("<title>", '<meta name="robots" content="noindex"><title>')],
  "/noindex-second": [200, "text/html", file("after").toString().replace("<title>", '<meta name="robots" content="max-image-preview:large"><meta name="Robots" content="noindex"><title>')],
  "/noindex-googlebot": [200, "text/html", file("after").toString().replace("<title>", '<meta name="googlebot" content="noindex"><title>')],
  "/noindex-header": [200, "text/html", file("after"), { "x-robots-tag": "unavailable_after: Wed, 25 Jun 2030 15:00:00 PST, NoIndex" }],
  "/noindex-date": [200, "text/html", file("after"), { "x-robots-tag": "unavailable_after: 25 Jun 2030, 15:00 GMT, noindex" }],
  "/noindex-google": [200, "text/html", file("after"), { "x-robots-tag": "otherbot: nofollow, googlebot: none" }],
  "/other-robot": [200, "text/html", file("after"), { "x-robots-tag": "max-image-preview:none, unavailable_after: 25 Jun 2030 15:00:00 PST, archive.org_bot: nofollow, noindex" }],
  "/jump": [200, "text/html", '<!doctype html><title>Moved</title><meta http-equiv="refresh" content="0; url=/good">'],
  "/data": [200, "application/json", "{}"],
  "/private": [403, "text/html", file("after")],
};
const server = createServer((req, res) => {
  const [status, type, body, more] = PAGES[req.url] ?? [404, "text/html", file("after")];
  res.writeHead(status, { "content-type": type, ...more }).end(body);
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
after(() => server.close());
const base = `http://127.0.0.1:${server.address().port}`;

// not spawnSync: the server is in this process. The folder is empty, as when somebody tries the tool for the first time.
async function gate(...args) {
  const child = spawn("node", [join(ROOT, "bin", "seo-gate.js"), ...args], { cwd: mkdtempSync(join(tmpdir(), "gates-empty-")) });
  let stdout = "", stderr = "";
  child.stdout.on("data", (d) => { stdout += d; });
  child.stderr.on("data", (d) => { stderr += d; });
  const status = await new Promise((done) => child.on("close", done));
  return { status, stdout, stderr };
}

test("an address gives the same result as the folder of that page", async () => {
  for (const [path, name] of [["/", "before"], ["/good", "after"]]) {
    const folder = cli("seo-gate", join(ROOT, "examples", name));
    assert.deepEqual(await gate(base + path), { status: folder.status, stdout: folder.stdout, stderr: "" });
  }
  assert.equal(JSON.parse((await gate(base + "/", "--json")).stdout).problems.length, 4);
});

test("a redirect is followed, and the result names the page that was read", async () => {
  const r = await gate(base + "/moved");
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^FAIL \/shop\/ \[title-length\]/);
});

test("the character set of the header or of the <meta> is used, so the title keeps its length", async () => {
  assert.equal((await gate(base + "/utf16")).stdout, "OK: 1 page(s) checked\n");
  for (const path of ["/header", "/meta", "/script", "/quoted", "/http-equiv", "/slash"]) {
    const { stdout } = await gate(base + path);
    assert.match(stdout, /\[description\]/, path);
    assert.doesNotMatch(stdout, /title-/, path);
  }
});

test("the page of an address is always checked: also if it is noindex or its name ends in 404", async () => {
  for (const path of ["/noindex", "/shop/404"]) {
    const r = await gate(base + path);
    assert.equal(r.status, 1, path);
    assert.match(r.stdout, /\n4 problem\(s\) in 1 page\(s\)\n$/, path);
  }
  const text = await gate(base + "/text"); // the header ends where the page starts
  assert.equal(text.status, 1, text.stderr);
  assert.match(text.stdout, /missing <title>/);
});

test("an address that asks search engines not to show it gives a warning, and the result does not change", async () => {
  for (const [path, status, where] of [["/noindex", 1, '<meta name="robots">'], ["/noindex-second", 0, '<meta name="robots">'], ["/noindex-googlebot", 0, '<meta name="googlebot">'], ["/noindex-header", 0, "the X-Robots-Tag header"], ["/noindex-date", 0, "the X-Robots-Tag header"], ["/noindex-google", 0, "the X-Robots-Tag header"]]) {
    const r = await gate(base + path);
    assert.deepEqual([r.status, r.stderr], [status, `warning: this page asks search engines not to show it: noindex in ${where}\n`], path);
    assert.equal(JSON.parse((await gate(base + path, "--json")).stdout).pages, 1);
  }
  assert.deepEqual(await gate(base + "/other-robot"), { status: 0, stdout: "OK: 1 page(s) checked\n", stderr: "" });
});

test("an address that gives no page is exit 2 with the reason, never a pass", async () => {
  const closed = createServer();
  await new Promise((ready) => closed.listen(0, "127.0.0.1", ready));
  const { port } = closed.address();
  await new Promise((done) => closed.close(done));
  for (const [address, reason] of [[base + "/none", /answered 404$/], [base + "/private", /answered 403\. It may turn programs away: give the folder of the site instead$/], [base + "/jump", /sends the browser to another address/], [base + "/data", /not an HTML page \(application\/json\)/], [`http://127.0.0.1:${port}/`, /ECONNREFUSED/], ["https://", /Invalid URL/]]) {
    const r = await gate(address);
    assert.deepEqual([r.status, r.stdout], [2, ""], address);
    assert.ok(r.stderr.startsWith(`cannot read ${address}: `), r.stderr);
    assert.match(r.stderr.trim(), reason);
    assert.equal(r.stderr.trim().split("\n").length, 1, r.stderr);
  }
});

test("a folder that is not there says so, and how to give an address", async () => {
  const r = await gate("example.com");
  assert.deepEqual([r.status, r.stdout], [2, ""]);
  assert.match((await gate("localhost:3000")).stderr, /with http:\/\/ or https:\/\/\n/);
  assert.match(r.stderr, /^"example\.com" is not a folder\. .*https:\/\/\nusage: seo-gate DIR\|URL /);
});
