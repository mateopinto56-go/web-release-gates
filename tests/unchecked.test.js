// A gate must not say that everything is fine when it did not look at something.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { ROOT, cli, site } from "./tmp.js";
import { join } from "node:path";
import { DEFAULTS } from "../lib/rules.js";

const page = ({ title = "A good page title here", path = "", head = "" } = {}) =>
  `<!doctype html><html lang="en"><head><title>${title}</title><meta name="description" content="A description that is long enough to pass the minimum length rule${path}."><link rel="canonical" href="https://example.com/${path}">${head}</head><body><h1>Hi</h1></body></html>`;

test("ai-readiness: a folder with no HTML pages is an error, not a pass", () => {
  const other = { "robots.txt": "User-agent: *\nAllow: /\nSitemap: https://example.com/sitemap.xml\n", "sitemap.xml": "<urlset></urlset>", "llms.txt": "# Ex\n\n## Pages\n\n- [Home](https://example.com/)\n" };
  for (const args of [[site({})], [site(other)], [site(other), "--require-llms"], [site(other), "--json"]]) {
    const r = cli("ai-readiness", ...args);
    assert.equal(r.status, 2, r.stdout); assert.equal(r.stdout, ""); assert.match(r.stderr, /no HTML pages found/);
  }
  assert.equal(cli("ai-readiness", site({ ...other, "index.html": page() })).status, 0);
});

test("seo-gate: pages skipped because of noindex are counted apart", () => {
  const noindex = '<meta name="robots" content="noindex">';
  const all = site({ "index.html": page({ title: "x", head: noindex }) });
  let r = cli("seo-gate", all);
  assert.equal(r.status, 0); assert.equal(r.stdout.trim(), "OK: 0 page(s) checked, 1 skipped (noindex)");
  assert.equal(r.stderr, "warning: no page was checked: they ask search engines not to show them (noindex)\n");
  assert.deepEqual(JSON.parse(cli("seo-gate", all, "--json").stdout), { pages: 0, skipped: 1, problems: [] });
  r = cli("seo-gate", site({ "index.html": page({ title: "x", head: '<meta name="robots" content="max-image-preview:large">' + noindex }) }));
  assert.equal(r.stdout.trim(), "OK: 0 page(s) checked, 1 skipped (noindex)"); // the second tag counts too
  r = cli("seo-gate", site({ "index.html": page({ title: "x" }), "b.html": page({ title: "x", head: noindex }) }));
  assert.equal(r.status, 1); assert.match(r.stdout, /1 problem\(s\) in 1 page\(s\), 1 skipped \(noindex\)/);
  assert.equal(cli("seo-gate", site({ "index.html": page() })).stdout.trim(), "OK: 1 page(s) checked");
  const cfg = join(site({ "gate.json": '{"skipNoindex": false}' }), "gate.json");
  r = cli("seo-gate", all, "--config", cfg);
  assert.equal(r.status, 1); assert.match(r.stdout, /1 problem\(s\) in 1 page\(s\)$/m);
});

test("seo-gate: a name it does not know in the configuration gives a warning", () => {
  const d = site({ "index.html": page() });
  const run = (value) => cli("seo-gate", d, "--config", join(site({ "gate.json": JSON.stringify(value) }), "gate.json"));
  for (const [value, name] of [[{ titel: { max: 40 } }, "titel"], [{ title: { maxx: 40 } }, "title.maxx"], [{ description: { Min: 1 } }, "description.Min"], [{ requireh1: false }, "requireh1"], [{ toString: 1 }, "toString"]]) {
    const r = run(value);
    assert.equal(r.status, 0, name + r.stdout + r.stderr);
    assert.equal(r.stderr.trim().split("\n").length, 1, r.stderr); assert.ok(r.stderr.includes(`"${name}"`), r.stderr);
  }
  assert.equal(run({ titel: {}, title: { maxx: 1, max: 3 } }).status, 1); // the problems still decide the exit code
  const example = JSON.parse(readFileSync(join(ROOT, "examples", "gate.example.json"), "utf8"));
  for (const value of [DEFAULTS, example, {}, { title: null }]) assert.equal(run(value).stderr, "");
});

test("JSON-LD is read when the type has no quotes", () => {
  for (const type of ["application/ld+json", " application/ld+json", '"application/ld+json; charset=utf-8"', "'application/ld+json'"]) {
    const head = (json) => ({ head: `<script id=a type=${type}>${json}</script>` });
    const bad = site({ "index.html": page(head("{broken")) }), good = site({ "index.html": page(head('{"@context":"https://schema.org","@type":"Thing","name":"x"}')) });
    for (const tool of ["ai-readiness", "seo-gate"]) {
      assert.equal(cli(tool, bad).status, 1, tool + type); assert.equal(cli(tool, good).status, 0, tool + type);
    }
  }
  const glued = site({ "index.html": page({ head: '<script id="a"type="application/ld+json">{broken</script>' }) }); // no space before type: browsers read it
  for (const tool of ["ai-readiness", "seo-gate"]) assert.equal(cli(tool, glued).status, 1, tool);
  const slash = site({ "index.html": page({ head: '<script/type="application/ld+json">{broken</script>' }) }); // a slash also separates attributes
  for (const tool of ["ai-readiness", "seo-gate"]) assert.equal(cli(tool, slash).status, 1, tool);
  const other = site({ "index.html": page({ head: "<script type=application/ld+jsonx>{broken</script><script data-type=application/ld+json>{broken</script>" }) });
  assert.equal(cli("seo-gate", other).status, 0); // not JSON-LD
});

test("ai-readiness: a sitemap that is not a sitemap is a failure", () => {
  const run = (files) => cli("ai-readiness", site({ "index.html": page(), ...files }));
  const url = "<url><loc>https://example.com/</loc></url>";
  for (const bad of ["not xml", "", "<!doctype html><html><body>Not found</body></html>", `<urlset>${url}`, `<!-- <urlset>${url}</urlset> -->`, "<urlset><sitemapindex/>",
    // cut in half inside a comment, a CDATA section or an instruction: the closing tag in there does not count
    `<urlset>${url}<!-- </urlset>`, `<urlset>${url}<![CDATA[ </urlset>`, `<urlset>${url}<?x </urlset>`, "<a.b:urlset></aXb:urlset>"]) {
    const r = run({ "sitemap.xml": bad });
    assert.equal(r.status, 1, bad); assert.match(r.stdout, /FAIL \[sitemap\] sitemap\.xml/);
  }
  assert.match(run({ "sitemap-index.xml": "x" }).stdout, /FAIL \[sitemap\] sitemap-index\.xml/);
  assert.equal(run({ "sitemap.xml": "<urlset/>", "sitemap-index.xml": "x" }).status, 1); // both are read
  for (const good of [`\ufeff<?xml version="1.0" encoding="UTF-8"?>\n<?xml-stylesheet href="a.xsl"?>\n<!-- made by x -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${url}</urlset>\n<!-- end -->\n`,
    "<urlset/>", "<s:urlset xmlns:s='http://www.sitemaps.org/schemas/sitemap/0.9'></s:urlset >", "<sitemapindex><sitemap><loc>https://example.com/a.xml</loc></sitemap></sitemapindex>",
    // sitemaps.org also allows RSS and Atom feeds
    '<rss version="2.0"><channel></channel></rss>', '<!DOCTYPE rss [<!ENTITY nbsp "&#160;"> <!ENTITY b "]">]>\n<rss version="2.0"><channel></channel></rss>', "<urlset data-x='a/>b'></urlset>",
    // inside a CDATA section, "<!--" is text; a name before ":" can have a dot; "]>" can be inside a quoted value of the DOCTYPE
    `<urlset>${url}<![CDATA[Use <!-- to open a comment]]></urlset>\n<!-- made by x -->`, "<a.b:urlset xmlns:a.b='x'></a.b:urlset>",
    `<!DOCTYPE urlset [<!-- don't ]> --><?x don't ]> ?><!ENTITY b "]>">]>\n<urlset>${url}</urlset>`, `<!DOCTYPE urlset SYSTEM "a>[b"><urlset></urlset>`,
    '<feed xmlns="http://www.w3.org/2005/Atom"></feed>']) {
    const r = run({ "sitemap.xml": good });
    assert.equal(r.status, 0, good + r.stdout); assert.doesNotMatch(r.stdout, /\[sitemap\]/);
  }
});

test("ai-readiness: a folder called sitemap.xml counts as a missing sitemap", () => {
  const d = site({ "index.html": page() });
  mkdirSync(join(d, "sitemap.xml"));
  const r = cli("ai-readiness", d);
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /WARN \[sitemap\] no sitemap\.xml/);
});

test("ai-readiness: a Product without review, aggregateRating or offers fails, and one with an @id only gives a warning", () => {
  const p = { "@type": "Product", name: "P" }, offers = { "@type": "Offer", price: 1, priceCurrency: "USD" };
  const run = (o) => cli("ai-readiness", site({ "index.html": page({ head: `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...o })}</script>` }) }));
  const says = (o) => { const r = run(o); return [r.status, (/^\w+(?= +\[jsonld\] .*Product)/m.exec(r.stdout) ?? [""])[0]].join(" ").trim(); };
  for (const o of [p, { ...p, offers: [], review: "" }, { "@graph": [{ "@type": "WebSite", name: "W" }, p] }]) assert.equal(says(o), "1 FAIL", JSON.stringify(o));
  for (const prop of ["review", "aggregateRating", "offers"]) assert.equal(says({ ...p, [prop]: { "@type": "Thing" } }), "0", prop);
  // the same @id is the same item: the rest of it can be in another node, or in another block of the page
  const byId = { ...p, "@id": "#p" };
  assert.equal(says({ "@graph": [byId, { "@id": "#p", offers }] }), "0");
  assert.equal(says(byId), "0 WARN");
  assert.equal(says({ "@graph": [byId, { "@type": "Review", itemReviewed: { "@id": "#p" }, reviewRating: { "@type": "Rating", ratingValue: 4 }, author: "A" }] }), "0 WARN");
  assert.equal(says({ "@graph": [byId, { "@type": "ProductGroup", name: "G", hasVariant: [{ "@id": "#p" }] }] }), "0 WARN");
  assert.equal(says({ ...p, isVariantOf: { "@id": "#g" } }), "0 WARN");
  assert.equal(says({ ...p, inProductGroupWithID: "g1" }), "0 WARN"); // Google's other way to name the group of a variant
  // a Product inside another item is not checked for this
  assert.equal(says({ "@type": "ProductGroup", name: "G", hasVariant: [p] }), "0");
});

test("the error page and the pages that only redirect are left out, as search engines do", () => {
  const refresh = (content, wrap = (x) => x) => `<!doctype html><html><head><title>Redirecting...</title>${wrap(`<meta http-equiv="Refresh" content="${content}">`)}</head><body><a href="a">a</a></body></html>`;
  const bare = "<!doctype html><title>Not found</title>";
  const files = { "index.html": page(), "404.html": bare, "es/404.html": bare, "404/index.html": bare, "old.html": refresh("0; URL=/new") };
  let r = cli("seo-gate", site(files));
  assert.equal(r.status, 0, r.stdout); assert.equal(r.stdout.trim(), "OK: 1 page(s) checked, 4 skipped (redirect, 404)");
  r = cli("llms-txt", "generate", site(files), "--site-url", "https://example.com", "--name", "Ex");
  assert.doesNotMatch(r.stdout, /404|old/); assert.match(r.stdout, /https:\/\/example\.com\//);
  const cfg = join(site({ "gate.json": '{"skipNoindex": false}' }), "gate.json");
  assert.match(cli("seo-gate", site(files), "--config", cfg).stdout, /in 5 page\(s\)$/m);
  for (const instant of ["0;url=/new", "0, /new", "0 url='/new'", "00.5; url=/new", ".0;url=/new"]) assert.equal(cli("seo-gate", site({ "a.html": refresh(instant) })).status, 0, instant);
  // these stay on the page: a wait, a reload, and a <meta> that a browser with scripts does not use
  for (const stays of [refresh("5; url=/new"), refresh("10;url=/new"), ...["0", "0;", "0 ;", "; url=/new", "0; url=", "0;URL = ''"].map((c) => refresh(c)), ...["noscript", "template"].map((tag) => refresh("0; url=/new", (x) => `<${tag}>${x}</${tag}>`))]) assert.equal(cli("seo-gate", site({ "a.html": stays })).status, 1, stays);
  // a page about the number is a page
  for (const name of ["area/404/index.html", "error-404.html", "4040.html"]) assert.equal(cli("seo-gate", site({ [name]: bare })).status, 1, name);
});
