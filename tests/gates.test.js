import test from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, readFileSync, existsSync, symlinkSync } from "node:fs";
import { ROOT, cli, mkdtempSync, site } from "./tmp.js";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { parsePage, routeOf } from "../lib/html.js";
import { generate, validate } from "../lib/llms.js";
import { ratio, passes } from "../lib/contrast.js";
import { checkJsonLd, parseRobots, crawlerAccess } from "../lib/ai.js";
import { audit as auditA11y } from "../lib/axe.js";

const page = ({ title = "A good page title here", desc = "A description that is long enough to pass the default minimum length rule.", canonical = "https://example.com/", h1 = 1, lang = 'lang="en"', extra = "", body = "" } = {}) =>
  `<!doctype html><html ${lang}><head><title>${title}</title><meta name="description" content="${desc}">${canonical ? `<link rel="canonical" href="${canonical}">` : ""}${extra}</head><body>${"<h1>Hi</h1>".repeat(h1)}${body}</body></html>`;

test("routeOf maps file paths to routes", () => {
  assert.equal(routeOf("dist", "dist/index.html"), "/");
  assert.equal(routeOf("dist", "dist/blog/index.html"), "/blog/");
  assert.equal(routeOf("dist", "dist/about.html"), "/about");
  assert.equal(routeOf("dist", "dist/reindex.html"), "/reindex");
  assert.equal(routeOf("dist", "dist/blog/myindex.html"), "/blog/myindex");
});

test("parsePage extracts head data", () => {
  const p = parsePage(page({ extra: '<script type="application/ld+json">{"@type":"Thing"}</script>', body: '<img src="a.png">' }));
  assert.equal(p.title, "A good page title here");
  assert.deepEqual(p.canonicals, ["https://example.com/"]);
  assert.equal(p.h1, 1); assert.equal(p.lang, "en");
  assert.equal(p.jsonld.length, 1); assert.equal(p.imagesWithoutAlt, 1);
});

test("seo-gate passes a good site and fails each broken rule", () => {
  const good = site({ "index.html": page(), "about/index.html": page({ title: "About this example site", desc: "A different description that is also long enough for the rule.", canonical: "https://example.com/about/" }) });
  assert.equal(cli("seo-gate", good).status, 0);
  const cases = [
    ["title-length", page({ title: "Hi" })],
    ["title-truncated", page({ title: "A title that was cut off with an ellipsis\u2026" })],
    ["description", page({ desc: "" }).replace(/<meta name="description"[^>]*>/, "")],
    ["description-length", page({ desc: "short" })],
    ["description-truncated", page({ desc: "A description that is long enough for the minimum length but was cut off\u2026" })],
    ["canonical", page({ canonical: "" })],
    ["canonical-multiple", page({ extra: '<link rel="canonical" href="https://example.com/b/">' })],
    ["canonical-https", page({ canonical: "http://example.com/" })],
    ["h1", page({ h1: 2 })],
    ["lang", page({ lang: "" })],
    ["image-alt", page({ body: '<img src="x.png">' })],
    ["jsonld", page({ extra: '<script type="application/ld+json">{bad</script>' })],
  ];
  for (const [rule, html] of cases) {
    const r = cli("seo-gate", site({ "index.html": html }));
    assert.equal(r.status, 1, rule);
    assert.match(r.stdout, new RegExp("\\[" + rule + "\\]"), rule);
  }
});

test("seo-gate measures the width of Chinese, Japanese and Korean text", () => {
  const run = (title, desc) => cli("seo-gate", site({ "index.html": page({ title, desc }) }));
  const good = "\u6771\u4eac\u306e\u5c0f\u3055\u306a\u30d1\u30f3\u5c4b\u3055\u3093"; // 11 characters, as wide as 22
  assert.equal(run(good, good.repeat(3)).status, 0);
  assert.equal(run("\uc11c\uc6b8\uc758 \uc791\uc740 \ube75\uc9d1 \uc774\uc57c\uae30", good.repeat(3)).status, 0);
  assert.equal(run("\u30b3\u30fc\u30d2\u30fc\u30b7\u30e7\u30c3\u30d7", good.repeat(3)).status, 0); // with the long vowel mark, which is not in the Katakana script
  assert.match(run("\uff7a\uff70\uff8b\uff70\uff7c\uff6e\uff6f\uff8c\uff9f", good.repeat(3)).stdout, /title is 9 characters \(expected/); // half-width
  const long = run(good.repeat(4), good.repeat(8));
  assert.equal(long.status, 1);
  assert.match(long.stdout, /title is 88 characters wide, counting each Chinese, Japanese or Korean one as two \(expected 15-65\)/);
  assert.match(long.stdout, /description is 176 characters wide/);
  assert.match(run("Hi", good.repeat(3)).stdout, /title is 2 characters \(expected/);
});

test("seo-gate: duplicates, noindex skip and config overrides", () => {
  const dup = site({ "a/index.html": page({ canonical: "https://example.com/a/" }), "b/index.html": page({ canonical: "https://example.com/b/" }) });
  const { stdout } = cli("seo-gate", dup);
  assert.match(stdout, /title-duplicate/);
  assert.match(stdout, /description-duplicate/);
  const noindex = site({ "index.html": page({ title: "x", extra: '<meta name="robots" content="noindex">' }) });
  assert.equal(cli("seo-gate", noindex).status, 0);
  const cfg = join(mkdtempSync(join(tmpdir(), "cfg-")), "gate.json");
  writeFileSync(cfg, JSON.stringify({ title: { min: 2, max: 200 } }));
  assert.equal(cli("seo-gate", site({ "index.html": page({ title: "Hi" }) }), "--config", cfg).status, 0);
});

test("seo-gate usage errors", () => {
  const d = site({ "index.html": page() });
  const fileArg = join(d, "index.html");
  const badJson = join(mkdtempSync(join(tmpdir(), "cfg-")), "bad.json");
  writeFileSync(badJson, "{not json");
  const nullJson = join(mkdtempSync(join(tmpdir(), "cfg-")), "null.json");
  writeFileSync(nullJson, "null");

  for (const args of [
    [],
    [site({ "x.txt": "no html" })],
    [d, "--config", join(d, "missing.json")],
    [d, "--config"],
    [d, "--config", badJson],
    [d, "--config", nullJson],
    [fileArg],
  ]) {
    const r = cli("seo-gate", ...args);
    assert.equal(r.status, 2, `seo-gate ${args.join(" ")}`);
    assert.ok(r.stderr.trim().length > 0);
    assert.doesNotMatch(r.stderr, /\n\s+at /);
  }

  for (const args of [
    [fileArg],
    [d, "--crawlers"],
  ]) {
    const r = cli("ai-readiness", ...args);
    assert.equal(r.status, 2, `ai-readiness ${args.join(" ")}`);
    assert.ok(r.stderr.trim().length > 0);
    assert.doesNotMatch(r.stderr, /\n\s+at /);
  }
});

test("seo-gate and ai-readiness: option values that are not usable are usage errors", () => {
  const d = site({ "index.html": page() });
  const c = site({ "list.json": "[1]", "text.json": '"abc"' });
  for (const [tool, ...args] of [
    ["seo-gate", d, "--config", c],
    ["seo-gate", d, "--config", join(c, "list.json")],
    ["seo-gate", d, "--config", join(c, "text.json")],
    ["seo-gate", d, "--config", "--json"],
    ["ai-readiness", d, "--crawlers", ","],
    ["ai-readiness", d, "--crawlers", "--json"],
  ]) {
    const r = cli(tool, ...args);
    assert.equal(r.status, 2, `${tool} ${args.join(" ")}: ${r.stderr}`);
    assert.doesNotMatch(r.stderr, /\n\s+at /);
  }
});

test("llms.txt: generate follows the format and validates; invalid files fail", () => {
  const d = site({ "index.html": page({ title: "Home page of the example" }), "guides/start/index.html": page({ title: "Getting started guide", canonical: "https://example.com/guides/start/" }),
    "legal/index.html": page({ title: "Legal notice for the site", canonical: "https://example.com/legal/" }) });
  const out = join(d, "llms.txt");
  assert.equal(cli("llms-txt", "generate", d, "--site-url", "https://example.com", "--name", "Example", "--summary", "A sample site.", "--optional", "/legal", "--out", out).status, 0);
  const text = readFileSync(out, "utf8");
  assert.match(text, /^# Example\n\n> A sample site\.\n/);
  assert.match(text, /## Guides\n\n- \[Getting started guide\]\(https:\/\/example\.com\/guides\/start\/\)/);
  assert.ok(text.indexOf("## Optional") > text.indexOf("## Guides"));
  assert.equal(cli("llms-txt", "check", out).status, 0);
  assert.deepEqual(validate(text), []);
  assert.ok(validate("no heading").length >= 1);
  assert.ok(validate("# T\n\n> s\n\n## S\n\n- not a link\n").some((p) => /malformed/.test(p)));
  assert.equal(cli("llms-txt").status, 2);
});

test("llms.txt: generate rejects invalid URLs as usage errors", () => {
  const d = site({ "index.html": page() });
  const out = join(d, "must-not-exist.txt");
  const badUrl = cli("llms-txt", "generate", d, "--site-url", "example.com", "--name", "Example", "--summary", "A sample site.", "--out", out);
  assert.equal(badUrl.status, 2);
  assert.match(badUrl.stderr, /--site-url must be an absolute http:\/\/ or https:\/\//);
  assert.equal(existsSync(out), false);

  const normalizedUrl = cli("llms-txt", "generate", d, "--site-url", "https:example.com", "--name", "Example", "--summary", "A sample site.", "--out", out);
  assert.equal(normalizedUrl.status, 2);
  assert.match(normalizedUrl.stderr, /--site-url must be an absolute http:\/\/ or https:\/\//);
  assert.equal(existsSync(out), false);

});

test("llms.txt: --summary is optional and the file without it passes check", () => {
  const d = site({ "index.html": page() });
  const out = join(d, "llms.txt");
  const noSummary = cli("llms-txt", "generate", d, "--site-url", "https://example.com", "--name", "Example", "--out", out);
  assert.equal(noSummary.status, 0, noSummary.stderr);
  assert.match(readFileSync(out, "utf8"), /^# Example\n\n## Pages\n/);
  assert.equal(cli("llms-txt", "check", out).status, 0);
});

test("llms.txt: an empty operand is a usage error in both forms", () => {
  const d = site({ "index.html": page() });
  const base = ["generate", d, "--site-url", "https://example.com", "--name", "Example"];
  for (const extra of [["--out="], ["--out", ""], ["--summary="], ["--summary", ""], ["--optional="], ["--optional", ""]]) {
    const r = cli("llms-txt", ...base, ...extra);
    assert.equal(r.status, 2, JSON.stringify(extra));
    assert.equal(r.stdout, "", JSON.stringify(extra));
  }
});

test("llms.txt: generate rejects an option it does not know", () => {
  const d = site({ "index.html": page() });
  const r = cli("llms-txt", "generate", d, "--verbose", "--site-url", "https://example.com", "--name", "Example");
  assert.equal(r.status, 2, r.stderr);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /"--verbose"/);
});

test("llms.txt: generate rejects a missing summary operand before writing", () => {
  const d = site({ "index.html": page() });
  const out = join(d, "missing-summary.txt");
  const result = cli("llms-txt", "generate", d, "--site-url", "https://example.com", "--name", "Example", "--summary", "--out", out);
  assert.equal(result.status, 2);
  assert.match(result.stderr, /--summary T/);
  assert.equal(existsSync(out), false);
});

test("llms.txt: generate preserves dash-leading summary text", () => {
  const d = site({ "index.html": page() });
  const out = join(d, "dash-summary.txt");
  const result = cli("llms-txt", "generate", d, "--site-url", "https://example.com", "--name", "Example", "--summary", "--A dash-leading summary.", "--out", out);
  assert.equal(result.status, 0, result.stderr);
  assert.match(readFileSync(out, "utf8"), /^# Example\n\n> --A dash-leading summary\./);

  const optionName = cli("llms-txt", "generate", d, "--site-url", "https://example.com", "--name", "Example", "--summary=--summary", "--out", out);
  assert.equal(optionName.status, 0, optionName.stderr);
  assert.match(readFileSync(out, "utf8"), /^# Example\n\n> --summary\n/);

  const intended = join(d, "intended-output.txt");
  const rogue = join(d, "rogue-output.txt");
  const optionLikeName = cli("llms-txt", "generate", d, "--site-url", "https://example.com", "--name", "--out=" + rogue, "--summary", "A sample site.", "--out", intended);
  assert.equal(optionLikeName.status, 0, optionLikeName.stderr);
  assert.equal(existsSync(intended), true);
  assert.equal(existsSync(rogue), false);
  assert.match(readFileSync(intended, "utf8"), /^# --out=/);
});

test("llms.txt: generate preserves option-like output filenames and first-output precedence", () => {
  const d = site({ "index.html": page() });
  const cliPath = join(ROOT, "bin", "llms-txt.js");
  const optionLikeFile = spawnSync("node", [cliPath, "generate", d, "--site-url", "https://example.com", "--name", "Example", "--summary", "A sample site.", "--out", "--summary"], { cwd: d, encoding: "utf8" });
  assert.equal(optionLikeFile.status, 0, optionLikeFile.stderr);
  assert.equal(existsSync(join(d, "--summary")), true);
  assert.match(readFileSync(join(d, "--summary"), "utf8"), /^# Example/);

  const first = join(d, "first-output.txt");
  const second = join(d, "second-output.txt");
  writeFileSync(first, "old first output");
  writeFileSync(second, "old second output");
  const duplicateOutput = cli("llms-txt", "generate", d, "--site-url", "https://example.com", "--name", "Example", "--summary", "A sample site.", "--out", first, "--out", second);
  assert.equal(duplicateOutput.status, 0, duplicateOutput.stderr);
  assert.match(readFileSync(first, "utf8"), /^# Example/);
  assert.equal(readFileSync(second, "utf8"), "old second output");
});

test("llms.txt: generate refuses invalid generated content without writing it", () => {
  const d = site({ "index.html": page({ title: "" }) });
  const out = join(d, "invalid-llms.txt");
  const result = cli("llms-txt", "generate", d, "--site-url", "https://example.com", "--name", "Example", "--summary", "A sample site.", "--out", out);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /no H2 sections with link lists found/);
  assert.match(result.stderr, /output was not written/);
  assert.equal(existsSync(out), false);
  assert.equal(result.stdout, "");
});

test("llms.txt: generated validation diagnostics name the page without echoing its content", () => {
  const d = site({ "Private Section/private route.html": page({ title: "Private client record" }) });
  const out = join(d, "private-llms.txt");
  const result = cli("llms-txt", "generate", d, "--site-url", "https://example.com", "--name", "Example", "--summary", "A sample site.", "--out", out);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /link item does not match the required format: page "\/Private Section\/private route"/);
  assert.match(result.stderr, /output was not written/);
  assert.doesNotMatch(result.stderr, /Private client record|https:\/\/example\.com/);
  assert.equal(existsSync(out), false);
});

test("llms.txt: each page that cannot be listed is named, and the good ones are not", () => {
  const d = site({ "index.html": page(), "foo (1).html": page(), "empty.html": page({ title: "[]" }), "fine.html": page() });
  const r = cli("llms-txt", "generate", d, "--site-url", "https://example.com", "--name", "Example");
  assert.equal(r.status, 1);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /page "\/foo \(1\)"/);
  assert.match(r.stderr, /page "\/empty"/);
  assert.doesNotMatch(r.stderr, /page "\/(fine)?"/);
});

test("contrast ratio matches known WCAG values", () => {
  assert.equal(Math.round(ratio("#000", "#fff")), 21);
  assert.equal(passes("#777777", "#ffffff").passed, false);
  assert.equal(passes("#767676", "#ffffff").passed, true);
  assert.equal(passes("#777777", "#ffffff", { large: true }).passed, true);
  assert.equal(passes("#767676", "#ffffff", { level: "AAA" }).passed, false);
  assert.equal(cli("contrast", "#000", "#fff").status, 0);
  assert.equal(cli("contrast", "#aaa", "#fff").status, 1);
  assert.equal(cli("contrast", "red", "#fff").status, 2);
});

test("contrast reads rgb() with spaces, but not mixed separators or transparency", () => {
  assert.deepEqual(passes("rgb(119 119 119)", "#fff"), passes("rgb(119, 119, 119)", "#fff"));
  assert.deepEqual(passes("rgb(119 119 119)", "#fff"), { ratio: 4.47, need: 4.5, passed: false });
  for (const color of ["rgb(119, 119 119)", "rgb(119 119, 119)", "rgb(0 0 0 / 50%)"]) {
    assert.throws(() => passes(color, "#fff"), /unsupported color/, color);
  }
});

test("robots parsing and crawler access", () => {
  const r = parseRobots("User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /\n\nSitemap: https://example.com/sitemap.xml\n");
  assert.equal(crawlerAccess(r, "GPTBot"), "blocked");
  assert.equal(crawlerAccess(r, "ClaudeBot"), "allowed");
  assert.deepEqual(r.sitemaps, ["https://example.com/sitemap.xml"]);
});

test("robots names stop at the version, and the longest rule for every page wins", () => {
  const access = (text, agent = "GPTBot") => crawlerAccess(parseRobots(text), agent);
  for (const name of ["GPTBot/1.0", "gptbot*", "GPTBot (docs)", "GPTBot"]) assert.equal(access(`User-agent: ${name}\nDisallow: /\n`), "blocked", name);
  assert.equal(access("User-agent: GPTBot-Extra\nDisallow: /\n"), "allowed (no matching group)");
  assert.equal(access("User-agent: GPTBot\nDisallow: /\n", "GPTBot/1.0"), "blocked");
  assert.equal(access("User-agent: Google-Extended\nDisallow: *\n", "Google-Extended"), "blocked");
  assert.equal(access("User-agent: *\nDisallow: /*\nAllow: /\n"), "blocked");
  assert.equal(access("User-agent: *\nDisallow: /\nAllow: /*\n"), "allowed");
  assert.equal(access("User-agent: *\nDisallow: *\nAllow: /\n"), "allowed");
  assert.equal(access("User-agent: *\nDisallow: /*.pdf\nDisallow: /$\nDisallow:\n"), "allowed");
});

test("JSON-LD checks required properties and context", () => {
  assert.deepEqual(checkJsonLd('{"@context":"https://schema.org","@type":"Organization","name":"X"}'), []);
  assert.ok(checkJsonLd('{"@type":"Organization"}').some((p) => /@context/.test(p)));
  assert.ok(checkJsonLd('{"@context":"https://schema.org","@type":"FAQPage"}').some((p) => /mainEntity/.test(p)));
  assert.ok(checkJsonLd('{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"Q"}]}').some((p) => /acceptedAnswer/.test(p)));
  assert.deepEqual(checkJsonLd('{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"Q","acceptedAnswer":{"@type":"Answer","text":"A"}}]}'), []);
  assert.deepEqual(checkJsonLd("{nope"), ["invalid JSON"]);
});

test("ai-readiness: full site passes; blocked robots, bad llms.txt and bad JSON-LD fail", () => {
  const llms = "# Ex\n\n> Summary.\n\n## Pages\n\n- [Home](https://example.com/): Home page\n";
  const ok = site({ "index.html": page(), "robots.txt": "User-agent: *\nAllow: /\nSitemap: https://example.com/sitemap.xml\n", "sitemap.xml": "<urlset/>", "llms.txt": llms });
  const r = cli("ai-readiness", ok, "--require-llms");
  assert.equal(r.status, 0, r.stdout); assert.match(r.stdout, /GPTBot: allowed/);
  assert.equal(cli("ai-readiness", site({ "index.html": page(), "robots.txt": "User-agent: *\nDisallow: /\n" })).status, 1);
  assert.equal(cli("ai-readiness", site({ "index.html": page() }), "--require-llms").status, 1);
  assert.equal(cli("ai-readiness", site({ "index.html": page(), "llms.txt": "oops" })).status, 1);
  const badLd = page({ extra: '<script type="application/ld+json">{"@context":"https://schema.org","@type":"FAQPage"}</script>' });
  assert.equal(cli("ai-readiness", site({ "index.html": badLd })).status, 1);
  assert.equal(cli("ai-readiness", site({ "index.html": page(), "robots.txt": "User-agent: *\nAllow: /\n" }), "--crawlers", "MyBot").stdout.includes("MyBot"), true);
});

test("a11y-gate: self-test, good page passes, broken page fails", () => {
  assert.equal(cli("a11y-gate", "--self-test").status, 0);
  const good = site({ "index.html": page({ body: '<main><img src="a.png" alt="A chart"><button>Save</button></main>' }) });
  const r = cli("a11y-gate", good);
  assert.equal(r.status, 0, r.stdout);
  const bad = site({ "index.html": page({ body: '<img src="a.png"><button></button>' }) });
  const rb = cli("a11y-gate", bad);
  assert.equal(rb.status, 1); assert.match(rb.stdout, /image-alt|button-name/);
  assert.equal(cli("a11y-gate", bad, "--min-impact", "critical").status, 1);
  assert.equal(cli("a11y-gate").status, 2);
});

test("crawlerAccess treats Disallow: /* and repeated groups as blocking", () => {
  assert.equal(crawlerAccess(parseRobots("User-agent: *\nDisallow: /*\n"), "GPTBot"), "blocked");
  assert.equal(crawlerAccess(parseRobots("User-agent: *\nDisallow: /private\n\nUser-agent: *\nDisallow: /\n"), "GPTBot"), "blocked");
  assert.equal(crawlerAccess(parseRobots("User-agent: *\nAllow: /\n\nUser-agent: *\nDisallow: /\n"), "GPTBot"), "allowed");
});

test("parsePage decodes hex and named entities in the title", () => {
  assert.equal(parsePage("<title>It&#x27;s&nbsp;here &#8217;</title>").title, "It's here \u2019");
  // decoded once: an escaped entity stays literal text
  assert.equal(parsePage("<title>&#38;lt;b&amp;gt;</title>").title, "&lt;b&gt;");
  // names are case-sensitive as in HTML; 128-159 use the HTML replacement table
  assert.equal(parsePage("<title>&NbSp;&AMP;&#X41;</title>").title, "&NbSp;&A");
  assert.equal(parsePage("<title>It&#39s &#x41 x</title>").title, "It's A x");
  assert.equal(parsePage("<title>&#128;&#146;&#x9F;</title>").title, "\u20ac\u2019\u0178");
  assert.equal(parsePage('<meta name="description" content="It&#x27;s&nbsp;here &#8217;">').description, "It's here \u2019");
});

test("checkJsonLd does not throw on @type names inherited from Object", () => {
  for (const t of ["toString", "constructor", "__proto__"]) {
    assert.deepEqual(checkJsonLd(JSON.stringify({ "@context": "https://schema.org", "@type": t })), []);
  }
});

test("JSON-LD @graph root requires @context", () => {
  // @graph without @context should fail (inconsistent with plain object handling)
  assert.ok(checkJsonLd('{"@graph":[{"@type":"Organization","name":"X"}]}').some((p) => /@context/.test(p)));
});

test("a11y-gate: a page whose only defect is a marquee fails", () => {
  const page = (body) => `<!doctype html><html lang="en"><head><title>Offers</title></head><body><main><h1>Offers</h1>${body}</main></body></html>`;
  const r = cli("a11y-gate", site({ "index.html": page("<marquee>Sale today</marquee>") }));
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /\[marquee\]/);
  assert.equal(cli("a11y-gate", site({ "index.html": page("<math><marquee>x</marquee></math>") })).stderr.includes("TypeError"), false);
  assert.equal(cli("a11y-gate", site({ "index.html": page('<marquee style="display: none">Sale today</marquee>') })).status, 0);
});

test("a11y-gate: popover does not hide an svg", () => {
  const page = (body) => `<!doctype html><html lang="en"><head><title>Icons</title></head><body><main><h1>Icons</h1>${body}</main></body></html>`;
  const r = cli("a11y-gate", site({ "index.html": page('<svg popover role="img"></svg>') }));
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /\[svg-img-alt\]/);
});

test("a11y-gate validates --min-impact and accepts case-insensitive values", async () => {
  // Page with a moderate 'region' violation (h1 outside a landmark) and no serious/critical violations
  const moderateOnly = site({ "index.html": page() });
  assert.equal(cli("a11y-gate", moderateOnly, "--min-impact", "moderate").status, 1);
  assert.equal(cli("a11y-gate", moderateOnly, "--min-impact", "serious").status, 0);
  assert.equal(cli("a11y-gate", moderateOnly, "--min-impact", "Serious").status, 0);
  assert.equal(cli("a11y-gate", moderateOnly, "--min-impact", "high").status, 2);
  assert.equal(cli("a11y-gate", moderateOnly, "--min-impact").status, 2);
  await assert.rejects(() => auditA11y(page(), { minImpact: "high" }), RangeError);
  await assert.rejects(() => auditA11y(page(), { minImpact: null }), RangeError);
  assert.ok((await auditA11y("<main><h1>One</h1></main>", { minImpact: "minor" })).length > 0); // the lowest one is valid
});

test("parsePage and seo-gate ignore HTML comments when counting h1 and images", () => {
  const commented = page({
    body: `<!-- <h1>Old title</h1> -->
      <!--
        <h1>Draft heading</h1>
        <img src="draft.png">
      -->
      <img src="hero.png" alt="Hero">`,
  });
  const parsed = parsePage(commented);
  assert.equal(parsed.h1, 1);
  assert.equal(parsed.imagesWithoutAlt, 0);
  assert.equal(cli("seo-gate", site({ "index.html": commented })).status, 0);

  // Only h1 is inside a comment -> seo-gate fails [h1] with 0 found
  const onlyCommentedH1 = page({ h1: 0, body: "<!-- <h1>Hidden</h1> -->" });
  const r = cli("seo-gate", site({ "index.html": onlyCommentedH1 }));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /\[h1\].*found 0/);

  // Abrupt-closing empty comments (<!--> and <!--->) and --!> do not swallow real tags
  const html5Comments = parsePage(`<!--><h1>One</h1><!---><img src="a.png"><!-- c --!><!-- <img src="b.png"> -->`);
  assert.equal(html5Comments.h1, 1);
  assert.equal(html5Comments.imagesWithoutAlt, 1);

  // Unclosed comment ignores trailing tags through EOF
  const unclosed = parsePage(`<h1>One</h1><!-- <h1>Two</h1><img src="x.png">`);
  assert.equal(unclosed.h1, 1);
  assert.equal(unclosed.imagesWithoutAlt, 0);

  // Comment-like text inside quoted attributes, <title>, and JSON-LD <script> is preserved
  const preserved = parsePage(page({
    title: "Café <!-- not a comment --> guide",
    extra: '<script type="application/ld+json">{"@type":"Thing","description":"<!-- keep -->"}</script>',
    body: '<img src="a.png" data-open="<!--" alt="Real alt" data-close="-->"><!-- <img src="b.png"> -->',
  }));
  assert.equal(preserved.title, "Café <!-- not a comment --> guide");
  assert.equal(preserved.jsonld[0], '{"@type":"Thing","description":"<!-- keep -->"}');
  assert.equal(preserved.h1, 1);
  assert.equal(preserved.imagesWithoutAlt, 0);
});

test("comment-like text that a browser does not treat as a comment is kept", () => {
  // "<!--" inside a script string is script text, and the real comment after the script is still removed
  const script = parsePage('<script>var a = "<!--";</script><h1>One</h1><img src="a.png"><!-- <img src="b.png"> -->');
  assert.equal(script.h1, 1);
  assert.equal(script.imagesWithoutAlt, 1);

  // A bogus comment (<!x ...>) ends at the first ">", so the "<!--" inside it does not start a comment
  const bogus = parsePage('<!x <!-- ><h1>One</h1>');
  assert.equal(bogus.h1, 1);

  // Inside SVG, <![CDATA[ ... ]]> is text, so comment markers there are not comments
  const cdata = parsePage('<svg><![CDATA[<!-- <p>x</p> ]]></svg><!-- <h1>Two</h1> --><h1>One</h1>');
  assert.equal(cdata.h1, 1);

  // Comments inside <template> are removed too
  const template = parsePage('<template><!-- <h1>Two</h1><img src="b.png"> --></template><h1>One</h1>');
  assert.equal(template.h1, 1);
  assert.equal(template.imagesWithoutAlt, 0);

  // <noscript> is read as markup, as in a page without scripts, so a comment inside it is a comment
  const noscript = parsePage('<h1>One</h1><noscript><!-- <h1>Two</h1><img src="b.png"> --></noscript>');
  assert.equal(noscript.h1, 1);
  assert.equal(noscript.imagesWithoutAlt, 0);

  // Offsets stay aligned after astral characters and CRLF line endings
  const offsets = parsePage('<p>😀😀</p>\r\n<!--\r\n<h1>Two</h1><img src="b.png">\r\n-->\r\n<h1>One</h1><html lang="fr">');
  assert.equal(offsets.h1, 1);
  assert.equal(offsets.imagesWithoutAlt, 0);
});

// npm and npx start the tools through links without .js. Each call here must fail, so a tool that does nothing cannot pass.
for (const [tool, ...args] of [
  ["seo-gate", site({ "index.html": page({ h1: 0 }) })],
  ["llms-txt", "check", join(tmpdir(), "no-such-llms.txt")],
  ["ai-readiness"],
  ["a11y-gate", site({ "index.html": page({ lang: "" }) })],
  ["contrast", "#777", "#888"],
]) {
  test(`${tool}: a symlink without .js gives the same output and exit code as the script`, (t) => {
    const link = join(mkdtempSync(join(tmpdir(), "gates-link-")), tool);
    try { symlinkSync(join(ROOT, "bin", tool + ".js"), link); } catch (e) {
      if (process.platform === "win32" && e.code === "EPERM") return t.skip("needs permission to create symlinks");
      throw e;
    }
    const direct = cli(tool, ...args);
    const linked = spawnSync("node", [link, ...args], { encoding: "utf8" });
    assert.notEqual(direct.status, 0);
    assert.notEqual(direct.stdout + direct.stderr, "");
    // Node writes its process id in the warnings of a dependency
    const result = (r) => [r.status, r.stdout, r.stderr.replace(/\(node:\d+\)/g, "(node)")];
    assert.deepEqual(result(linked), result(direct));
  });
}

test("a11y-gate reads a page where a border that inherits or uses var() is next to another border property", async () => {
  for (const css of ["border: inherit; border-width: 1px", "border-left: 1px solid var(--line); border-width: 1px", "BORDER:unset;border-color:red"]) {
    const found = await auditA11y(`<!doctype html><html lang="en"><title>x</title><style>img { ${css} }</style><main><h1>x</h1><img src="a.png"></main>`);
    assert.deepEqual([...found].map((v) => v.id), ["image-alt"], css);
  }
  const ids = async (body) => [...await auditA11y(`<!doctype html><html lang="en"><title>x</title><style>h1 { border: inherit; border-width: 1px }</style><main><h1>x</h1>${body}</main>`)].map((v) => v.id);
  // without quotes, the value ends at the space: the alt after it stays
  assert.deepEqual(await ids("<img style=border:inherit alt=Logo src=a.png><img style=border-top:var(--x) alt=Logo src=a.png>"), []);
  // a comment ends where it ended, and nothing after it is lost
  for (const css of ["/* border: 1px solid var(--line) */ display: none", "border: inherit /* a; b */; display: none", "border: var(--a) /* c */ ; display: none", "border: var(--a) /*/ a; b */; display: none"]) assert.deepEqual(await ids(`<style>.x { ${css} }</style><img class="x" src="a.png">`), [], css);
  // a text written so that looking for the borders never ends
  const start = performance.now();
  await ids(`<p>border:${" ".repeat(150)}${"var(".repeat(37)}${" ".repeat(20000)}= ${"border:var(".repeat(2000)}</p>`);
  assert.ok(performance.now() - start < 10000);
});
