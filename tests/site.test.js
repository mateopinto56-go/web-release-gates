// seo-gate ADDRESS --site: all the pages that the sitemap of a published site lists.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { ROOT, site } from "./tmp.js";

const page = (name, title = `The page about ${name}`) => `<!doctype html><html lang="en"><head><title>${title}</title><meta name="description" content="What this shop says about ${name}, with the hours and the address."><link rel="canonical" href="https://example.com/${name}"></head><body><h1>${name}</h1></body></html>`;
const map = (...addresses) => `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${addresses.map((a) => `<url><loc>${a}</loc></url>`).join("")}</urlset>`;
const index = (...addresses) => `<sitemapindex>${addresses.map((a) => `<sitemap><loc>${a}</loc></sitemap>`).join("")}</sitemapindex>`;

// A server with these answers: a text, or [status, headers, body]. It counts what it is asked for.
async function serve(make) {
  const asked = [];
  const server = createServer((req, res) => {
    asked.push(req.url);
    const answer = answers[req.url] ?? [404, {}, "no"];
    const [status, headers, body] = Array.isArray(answer) ? answer : [200, {}, answer];
    res.writeHead(status, { "content-type": "text/html", ...headers }).end(body);
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`, answers = make(base);
  return { base, asked };
}

async function gate(...args) {
  const child = spawn("node", [join(ROOT, "bin", "seo-gate.js"), ...args]);
  let stdout = "", stderr = "";
  child.stdout.on("data", (d) => { stdout += d; });
  child.stderr.on("data", (d) => { stderr += d; });
  const status = await new Promise((done) => child.on("close", done));
  return { status, stdout, stderr };
}

test("it reads every page of the sitemaps that robots.txt names, and also finds what one page cannot show", async () => {
  const { base, asked } = await serve((base) => ({
    "/robots.txt": `User-agent: *\nDisallow:\nSitemap: ${base}/all.xml\n`,
    "/all.xml": index(`${base}/one.xml`, `${base}/two.xml.gz`, `${base}/lost.xml`),
    "/one.xml": map(`${base}/`, `<![CDATA[${base}/bread]]>`, `${base}/list?a=1&amp;b=2`, `${base}/list?a=1&#038;b=3`).replace("</url>", `<image:image><image:loc>${base}/photo.jpg</image:loc></image:image></url><!-- <url><loc>${base}/draft</loc></url> -->`),
    "/two.xml.gz": [200, {}, gzipSync(map(`${base}/old`, `${base}/cakes`, `${base}/gone`, `${base}/menu.pdf`, `${base}/hidden`, `${base}/other`, `${base}/jump`))],
    "/": page("everything"),
    "/bread": page("bread", "The same title twice"),
    "/list?a=1&b=2": page("the first list"),
    "/list?a=1&b=3": page("the second list"),
    "/old": [301, { location: "/cakes" }, ""],
    "/cakes": page("cakes", "The same title twice"),
    "/menu.pdf": [200, { "content-type": "application/pdf" }, "%PDF"],
    "/hidden": [200, { "x-robots-tag": "noindex" }, page("secrets", "x")],
    "/other": [302, { location: `${base.replace("127.0.0.1", "localhost")}/bread` }, ""],
    "/jump": '<!doctype html><title>Moved</title><meta http-equiv="refresh" content="0; url=/cakes">',
  }));
  const r = await gate(base, "--site");
  assert.deepEqual(r, { status: 1, stderr: "", stdout: [
    "FAIL /lost.xml [sitemap] it is not there, or it is not a sitemap",
    "FAIL /gone [sitemap] the sitemap lists this page, but the server answered 404",
    'FAIL /bread, /cakes [title-duplicate] same title on 2 pages: "The same title twice"',
    "3 problem(s) in 5 page(s), 4 skipped (redirect, not HTML, noindex)", ""].join("\n") });
  assert.ok(!asked.includes("/draft") && !asked.includes("/photo.jpg"), asked.join(" "));
  const json = JSON.parse((await gate(base, "--site", "--json")).stdout);
  assert.deepEqual([json.pages, json.skipped, json.problems.length], [5, 4, 3]);
});

test("a test copy is read in the copy, although its robots.txt and its sitemap give the addresses of the published site", async () => {
  const { base, asked } = await serve(() => ({
    "/robots.txt": "Sitemap: https://example.invalid/map.xml",
    "/map.xml": map("https://example.invalid/", "https://example.invalid/bread"),
    "/": page("everything"),
    "/bread": page("bread"),
  }));
  assert.deepEqual(await gate(base, "--site"), { status: 0, stdout: "OK: 2 page(s) checked\n", stderr: "" });
  assert.ok(asked.includes("/bread"));
});

test("a site below a path has its own sitemap, and the pages of the other sites are not read", async () => {
  const { base, asked } = await serve((base) => ({
    "/sitemap.xml": map(`${base}/`),
    "/docs/sitemap.xml": map(`${base}/docs/`, "https://example.invalid/away"),
    "/": page("everything"),
    "/docs/": page("docs"),
  }));
  assert.equal((await gate(`${base}/docs/`, "--site")).stdout, "OK: 1 page(s) checked\n");
  assert.ok(!asked.includes("/away"));
  assert.equal((await gate(base, "--site")).stdout, "OK: 1 page(s) checked\n");
});

test("it reads 200 pages at most, says so, and --max gives another number", async () => {
  const names = Array.from({ length: 205 }, (_, i) => `p${i}`);
  const { base } = await serve((base) => ({ "/": page("everything"), "/sitemap.xml": map(...names.map((n) => `${base}/${n}`)), ...Object.fromEntries(names.map((n) => [`/${n}`, page(n)])) }));
  const some = await gate(base, "--site");
  assert.deepEqual(some, { status: 0, stdout: "OK: 200 page(s) checked\n", stderr: "warning: the sitemap has more than 200 pages, and only the first 200 were read. --max gives another number\n" });
  assert.deepEqual(await gate(base, "--site", "--max", "205"), { status: 0, stdout: "OK: 205 page(s) checked\n", stderr: "" });
});

test("a site that cannot be read whole is exit 2 with the reason, never a pass", async () => {
  const { base } = await serve((base) => ({ "/": page("everything"), "/sitemap.xml": page("not a sitemap"), "/empty/": page("empty"), "/empty/sitemap.xml": map(), "/busy/": page("busy"), "/busy/sitemap.xml": map(`${base}/busy/`, `${base}/busy/2`), "/busy/2": [429, {}, "slow down"] }));
  for (const [path, reason] of [["/", `no page in its sitemap, ${base}/sitemap.xml. Give the folder of the site instead`], ["/empty/", `no page in its sitemap, ${base}/empty/sitemap.xml. Give the folder of the site instead`], ["/busy/", "the server answered 429: it asks for fewer requests. Give the folder of the site instead"], ["/none", "the server answered 404"]])
    assert.deepEqual(await gate(base + path, "--site"), { status: 2, stdout: "", stderr: `cannot read ${base + path}: ${reason}\n` });
});

test("--site is for an address, and --max is a number that goes with it", async () => {
  for (const [args, reason] of [[[site({ "index.html": page("a") }), "--site"], /^--site is for a web address/], [["http://127.0.0.1:9/", "--max", "5"], /^--max is /], [["http://127.0.0.1:9/", "--site", "--max", "0"], /^--max is /], [["http://127.0.0.1:9/", "--site", "--max", "ten"], /^--max is /]]) {
    const r = await gate(...args);
    assert.deepEqual([r.status, r.stdout], [2, ""], args.join(" "));
    assert.match(r.stderr, reason);
  }
});
