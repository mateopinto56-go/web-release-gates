// seo-gate and link-preview with ADDRESS --site: all the pages that the sitemap of a published site lists.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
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

const gate = (...args) => run("seo-gate", ...args);
async function run(tool, ...args) {
  const child = spawn("node", [join(ROOT, "bin", tool + ".js"), ...args]);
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
    "FAIL /lost.xml [sitemap] it cannot be read, or it is not a sitemap",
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

// Four ways to say OK without reading the site.
test("a home page that sends you to one language does not hide the others", async () => {
  const { base } = await serve((base) => ({
    "/": [302, { location: "/en/" }, ""], "/en/": page("everything"), "/es/": page("todo", "x"),
    "/sitemap.xml": index(`${base}/en/sitemap.xml`, `${base}/es/sitemap.xml`), "/en/sitemap.xml": map(`${base}/en/`), "/es/sitemap.xml": map(`${base}/es/`),
  }));
  for (const address of [base, `${base}/`]) assert.match((await gate(address, "--site")).stdout, /FAIL \/es\/ \[title-length\][\s\S]*in 2 page/, address);
});

test("the addresses of other sites do not use up the 200 pages, and a warning says how many there are", async () => {
  const { base } = await serve((base) => ({ "/": page("everything"), "/bread": page("bread"), "/sitemap.xml": index(`${base}/away.xml`, `${base}/ours.xml`), "/away.xml": map(...Array.from({ length: 9 }, (_, i) => `https://example.invalid/${i}`)), "/ours.xml": map(`${base}/`, `${base}/bread`) }));
  assert.deepEqual(await gate(base, "--site", "--max", "5"), { status: 0, stdout: "OK: 2 page(s) checked\n", stderr: "warning: 9 addresses of other sites in the sitemap were not read\n" });
});

test("a sitemap whose names have a prefix is read, and a feed gets a warning", async () => {
  const { base } = await serve((base) => ({ "/": page("everything"), "/bread": page("bread"), "/robots.txt": `Sitemap: ${base}/feed.xml\nSitemap: ${base}/ours.xml`, "/feed.xml": `<rss version="2.0"><channel><item><link>${base}/news</link></item></channel></rss>`, "/ours.xml": map(`${base}/`, `${base}/bread`).replace("<urlset xmlns=", "<sm:urlset xmlns:sm=").replace("</urlset>", "</sm:urlset>").replace(/<(\/?)(url|loc)>/g, "<$1sm:$2>") }));
  assert.deepEqual(await gate(base, "--site"), { status: 0, stdout: "OK: 2 page(s) checked\n", stderr: "warning: /feed.xml is a feed, RSS or Atom, and its pages were not read\n" });
});

test("a sitemap that mixes names with and without a prefix is read, and one that gives no address gets a warning", async () => {
  const { base } = await serve((base) => ({ "/": page("everything"), "/bread": page("bread"), "/sitemap.xml": index(`${base}/mixed.xml`, `${base}/none.xml`), "/none.xml": map(), "/mixed.xml": map(`${base}/`, `${base}/bread`).replace("<urlset", '<sm:urlset xmlns:sm="http://www.sitemaps.org/schemas/sitemap/0.9"').replace("</urlset>", "</sm:urlset>") }));
  assert.deepEqual(await gate(base, "--site"), { status: 0, stdout: "OK: 2 page(s) checked\n", stderr: "warning: no address was found in /none.xml\n" });
});

test("a sitemap that opens no page of the site is exit 2, not OK with 0 pages", async () => {
  const { base } = await serve((base) => ({ "/": page("everything"), "/menu.pdf": [200, { "content-type": "application/pdf" }, "%PDF"], "/away": [302, { location: `${base.replace("127.0.0.1", "localhost")}/` }, ""], "/sitemap.xml": map(`${base}/menu.pdf`, `${base}/away`) }));
  assert.deepEqual(await gate(base, "--site"), { status: 2, stdout: "", stderr: `cannot read ${base}: no address in its sitemap opens a page of this site. Give the folder of the site instead\n` });
});

test("a file of the site that is cut short is one that cannot be read", async () => {
  const cut = (text) => [200, { "content-length": text.length + 99, connection: "close" }, text];
  const { base } = await serve((base) => ({ "/": page("everything"), "/robots.txt": cut("Sitemap: /a.xml"), "/sitemap.xml": index(`${base}/good.xml`, `${base}/cut.xml`), "/good.xml": map(`${base}/`), "/cut.xml": cut(map(`${base}/bread`)) }));
  assert.deepEqual(await gate(base, "--site"), { status: 1, stdout: "FAIL /cut.xml [sitemap] it cannot be read, or it is not a sitemap\n1 problem(s) in 1 page(s)\n", stderr: "" });
});

test("it reads 200 pages at most, says so, and --max gives another number", async () => {
  const names = Array.from({ length: 205 }, (_, i) => `p${i}`);
  const { base } = await serve((base) => ({ "/": page("everything"), "/sitemap.xml": map(...names.map((n) => `${base}/${n}`)), ...Object.fromEntries(names.map((n) => [`/${n}`, page(n)])) }));
  const some = await gate(base, "--site");
  assert.deepEqual(some, { status: 0, stdout: "OK: 200 page(s) checked\n", stderr: "warning: the sitemap has more than 200 pages, and only the first 200 were read. --max gives another number\n" });
  assert.deepEqual(await gate(base, "--site", "--max", "205"), { status: 0, stdout: "OK: 205 page(s) checked\n", stderr: "" });
});

test("a sitemap with 50,000 addresses, the most it can have, is read in seconds", { timeout: 20_000 }, async () => {
  const { base } = await serve((base) => ({ "/": page("everything"), "/sitemap.xml": map(`${base}/`, ...Array.from({ length: 49_999 }, (_, i) => `${base}/a-page-with-a-long-address-as-they-are-in-a-real-shop/${i}`)) }));
  const r = await gate(base, "--site", "--max", "1");
  assert.deepEqual([r.status, r.stdout], [0, "OK: 1 page(s) checked\n"]);
});

test("a site that cannot be read whole is exit 2 with the reason, never a pass", async () => {
  const { base } = await serve((base) => ({ "/": page("everything"), "/sitemap.xml": page("not a sitemap"), "/empty/": page("empty"), "/empty/sitemap.xml": map(), "/busy/": page("busy"), "/busy/sitemap.xml": map(`${base}/busy/`, `${base}/busy/2`), "/busy/2": [429, {}, "slow down"] }));
  for (const [path, reason] of [["/", "no page found in its sitemap: /sitemap.xml cannot be read, or it is not a sitemap. Give the folder of the site instead"], ["/empty/", `no page found in its sitemap: ${base}/empty/sitemap.xml gave none. Give the folder of the site instead`], ["/busy/", "the server answered 429: it asks for fewer requests. Give the folder of the site instead"], ["/none", "the server answered 404"]])
    assert.deepEqual(await gate(base + path, "--site"), { status: 2, stdout: "", stderr: `cannot read ${base + path}: ${reason}\n` });
});

test("link-preview says which pages of a site have no picture, and asks for each picture once", async () => {
  const card = (base, name, picture) => page(name).replace("</head>", `${[["title", `About ${name}`], ["description", `All about ${name}`], ["url", `${base}/${name}`], ...(picture ? [["image", picture]] : [])].map(([k, v]) => `<meta property="og:${k}" content="${v}">`).join("")}</head>`);
  const picture = readFileSync(join(ROOT, "docs/seo-gate.webp")), webp = { "content-type": "image/webp" };
  const { base, asked } = await serve((base) => ({
    "/sitemap.xml": map(...["", "bread", "cakes", "none", "gone", "menu.pdf", "jump", "broken", "hidden"].map((n) => `${base}/${n}`)),
    "/": card(base, "", `${base}/a.webp`), "/bread": card(base, "bread", `${base}/a.webp`), "/cakes": card(base, "cakes", `${base}/a.webp`),
    "/none": card(base, "none"),
    "/menu.pdf": [200, { "content-type": "application/pdf" }, "%PDF"],
    "/jump": '<!doctype html><title>Moved</title><meta http-equiv="refresh" content="0; url=/cakes">',
    "/broken": card(base, "broken", `${base}/lost.webp`),
    "/hidden": [200, { "x-robots-tag": "noindex" }, card(base, "hidden")],
    "/a.webp": [200, webp, picture],
  }));
  assert.deepEqual(await run("link-preview", base, "--site"), { status: 1, stderr: "", stdout: [
    "FAIL /gone [sitemap] the sitemap lists this page, but the server answered 404",
    'FAIL /none [og:image] missing <meta property="og:image">',
    "FAIL /broken [og:image] the picture cannot be read: the server answered 404",
    'FAIL /hidden [og:image] missing <meta property="og:image">',
    "4 problem(s) in 6 page(s)", ""].join("\n") });
  assert.equal(asked.filter((a) => a === "/a.webp").length, 1);
});

test("--site is for an address, and --max is a number that goes with it", async () => {
  for (const [args, reason] of [[[site({ "index.html": page("a") }), "--site"], /^--site is for a web address/], [["http://127.0.0.1:9/", "--max", "5"], /^--max is /], [["http://127.0.0.1:9/", "--site", "--max", "0"], /^--max is /], [["http://127.0.0.1:9/", "--site", "--max", "ten"], /^--max is /]]) {
    for (const tool of ["seo-gate", "link-preview"]) {
      const r = await run(tool, ...args);
      assert.deepEqual([r.status, r.stdout], [2, ""], args.join(" "));
      assert.match(r.stderr, reason);
    }
  }
});
