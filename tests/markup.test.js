import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS, checkPage } from "../lib/rules.js";
import { parsePage } from "../lib/html.js";

test('a ">" inside a quoted attribute does not end the tag', () => {
  const text = "Plans for teams with > 10 users: compare the price and the limits of each plan.";
  assert.equal(parsePage(`<meta name="description" content="${text}">`).description, text);
  assert.equal(parsePage('<img title="a > b" src="x.png" alt="Chart">').imagesWithoutAlt, 0);
  assert.equal(parsePage("<img title='a > b' src=x.png>").imagesWithoutAlt, 1);
  assert.deepEqual(parsePage('<script data-note="a > b" type="application/ld+json">{bad</script>').jsonld, ["{bad"]);
});

test("an apostrophe in an unquoted value does not swallow the tags after it", () => {
  assert.equal(parsePage("<img title=it's src=x.png><p>it's</p><img src=y.png>").imagesWithoutAlt, 2);
});

test("alt without a value is an empty alt, as in HTML", () => {
  assert.equal(parsePage("<img src=x.png alt>").imagesWithoutAlt, 0);
  assert.equal(parsePage("<img alt src=x.png>").imagesWithoutAlt, 0);
});

test("an attribute name inside the value of another attribute does not count", () => {
  assert.equal(parsePage('<img title="set alt = text" src="x.png">').imagesWithoutAlt, 1);
  assert.equal(parsePage('<meta content="set name = robots" name="description">').description, "set name = robots");
});

test("tags written inside a script are text, not part of the page", () => {
  const p = parsePage('<h1>One</h1><script>const card = "<h1>Two</h1><img src=" + url + ">";</script><img src="real.png">');
  assert.equal(p.h1, 1);
  assert.equal(p.imagesWithoutAlt, 1);
});

test("the title of an SVG is not the title of the page", () => {
  assert.equal(parsePage("<svg><title>Icon</title></svg>").title, null);
});

test("JSON-LD is read with every way of writing the type", () => {
  for (const type of ['type="application/ld+json"', "type='application/ld+json'", "type=application/ld+json", 'TYPE = "Application/LD+JSON"', 'type="application/ld+json; charset=utf-8"', 'id="x"type="application/ld+json"'])
    assert.deepEqual(parsePage(`<script ${type}>{bad</script>`).jsonld, ["{bad"], type);
  for (const type of ['type="application/json"', 'data-type="application/ld+json"', 'type="application/ld+jsonx"'])
    assert.deepEqual(parsePage(`<script ${type}>{bad</script>`).jsonld, [], type);
});

test('lang="und" is reported: it says that the language is unknown', () => {
  const rules = (lang) => checkPage({ ...parsePage("<p>x</p>"), lang }, DEFAULTS).map((x) => x.rule);
  for (const lang of ["und", "UND", " und ", "und-Latn"]) assert.ok(rules(lang).includes("lang"), lang);
  assert.match(checkPage(parsePage('<html lang="und-Latn">'), DEFAULTS).find((p) => p.rule === "lang").message, /^lang="und-Latn" says/);
  assert.match(checkPage(parsePage(`<html lang="und-\x1b[31m${"x".repeat(99)}">`), DEFAULTS).find((p) => p.rule === "lang").message, /^lang="und-" says/);
  for (const lang of ["en", "es-CO", "zh-Hant"]) assert.ok(!rules(lang).includes("lang"), lang);
});
