import test from "node:test";
import assert from "node:assert/strict";
import { checkJsonLd, warnJsonLd } from "../lib/ai.js";
import { generate } from "../lib/llms.js";
import { checkPage, DEFAULTS } from "../lib/rules.js";
import { passes } from "../lib/contrast.js";

const ld = (o) => checkJsonLd(JSON.stringify({ "@context": "https://schema.org", ...o }));

test("a required property given as an empty list is reported", () => {
  assert.ok(ld({ "@type": "FAQPage", mainEntity: [] }).some((p) => /mainEntity/.test(p)));
});

test("a node with @context but no @type is reported", () => {
  assert.deepEqual(ld({ name: "N" }), ["node has @context but no @type"]);
});

test("JSON-LD that Google documents as valid is not reported", () => {
  const review = { "@type": "Review", reviewRating: { "@type": "Rating", ratingValue: 4 }, author: { "@type": "Person", name: "A" } };
  assert.deepEqual(ld({ "@type": "Product", name: "P", review }), []);
  assert.deepEqual(ld({ "@type": "Product", name: "P", review: [review] }), []);
  const q = { "@type": "Question", name: "Q", suggestedAnswer: [{ "@type": "Answer", text: "A" }] };
  assert.deepEqual(ld({ "@type": "QAPage", mainEntity: q }), []);
  assert.deepEqual(ld({ "@type": "ItemList", itemListElement: [{ "@type": "ListItem", position: 1, url: "https://example.com/a" }] }), []);
  assert.deepEqual(ld({ "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, item: { "@id": "https://example.com/", name: "Home" } }] }), []);
});

test("the same properties are still required elsewhere", () => {
  assert.ok(ld({ "@type": "Review", reviewRating: {}, author: "A" }).some((p) => /itemReviewed/.test(p)));
  assert.ok(ld({ "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: "Q", suggestedAnswer: { "@type": "Answer", text: "A" } }] }).some((p) => /acceptedAnswer/.test(p)));
  assert.ok(ld({ "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, item: "https://example.com/" }] }).some((p) => /"name"/.test(p)));
  assert.ok(ld({ "@type": "QAPage", mainEntity: { "@type": "Question", suggestedAnswer: { "@type": "Answer", text: "A" } } }).some((p) => /"name"/.test(p)));
});

// Shortened from the complete examples in https://developers.google.com/search/docs/appearance/structured-data
test("the complete examples in Google's documentation pass, and close ones that lack something do not", () => {
  const list = (item) => ({ "@type": "ItemList", itemListElement: [{ "@type": "ListItem", position: 1, item }] });
  const quiz = (question) => ({ "@type": "Quiz", hasPart: [{ "@type": "Question", acceptedAnswer: { "@type": "Answer", text: "A" }, ...question }] });
  const review = (extra) => ({ "@type": "Product", name: "P", review: { "@type": "Review", author: { "@type": "Person", name: "N" }, ...extra } });
  const variant = (extra) => ({ "@type": "Product", isVariantOf: { "@id": "#coat" }, ...extra });
  const url = "https://www.example.com/coat/blue", image = "https://www.example.com/blue.jpg";
  const notes = (...names) => ({ "@type": "ItemList", itemListElement: names.map((name, i) => ({ "@type": "ListItem", position: i + 1, name })) });
  for (const good of [variant({ url }), { "@type": "ProductGroup", name: "Coat", hasVariant: [{ "@type": "Product", url }] }, review({ positiveNotes: notes("Light"), negativeNotes: notes("Thin") }),
    quiz({ eduQuestionType: "Flashcard", text: "Q" }), list({ "@type": "Event", name: "Tour", url, image }), list({ "@type": "LocalBusiness", name: "Museum", url, image }), list({ "@type": "NewsArticle", headline: "H", url })]) {
    assert.deepEqual(ld(good), [], JSON.stringify(good));
    assert.deepEqual(warnJsonLd(JSON.stringify(good)), [], JSON.stringify(good));
  }
  for (const [bad, missing] of [[variant({}), "name"], [variant({ url, offers: { "@type": "Offer", price: 1 } }), "name"], [variant({ url, sku: "1" }), "name"], [{ "@type": "Product", url }, "name"], [review({}), "reviewRating"], [review({ positiveNotes: notes("Light") }), "reviewRating"], [{ ...review({ positiveNotes: notes("Light", "Warm") }), "@type": "Restaurant" }, "reviewRating"],
    [quiz({ eduQuestionType: "Flashcard" }), "name"], [quiz({ text: "Q" }), "name"], [quiz({ eduQuestionType: "Multiple choice", text: "Q" }), "name"],
    [list({ "@type": "Event", url, image }), "name"], [list({ "@type": "Event", name: "Tour", url }), "startDate"], [list({ "@type": "LocalBusiness", name: "Museum", image }), "address"], [list({ "@type": "Movie", headline: "H" }), "name"], [{ "@type": "Event", name: "Tour", location: "Paris" }, "startDate"], [{ ...list({ "@type": "WebPage", headline: "H" }), "@type": "BreadcrumbList" }, "name"]])
    assert.ok(ld(bad).some((p) => p.endsWith(`"${missing}"`)), JSON.stringify(bad));
});

test("an empty suggestedAnswer or a ListItem outside an ItemList is still reported", () => {
  assert.ok(ld({ "@type": "QAPage", mainEntity: { "@type": "Question", name: "Q", suggestedAnswer: [] } }).some((p) => /acceptedAnswer/.test(p)));
  assert.ok(ld({ "@type": "ListItem", position: 1, url: "https://example.com/a" }).some((p) => /"name"/.test(p)));
});

test("a fully remote JobPosting needs no jobLocation", () => {
  const job = { "@type": "JobPosting", title: "T", description: "D", datePosted: "2026-01-01", hiringOrganization: { "@type": "Organization", name: "O" } };
  const remote = { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: "CO" } };
  assert.deepEqual(ld({ ...job, ...remote }), []);
  for (const partial of [{}, { jobLocationType: "TELECOMMUTE" }, { applicantLocationRequirements: remote.applicantLocationRequirements }])
    assert.ok(ld({ ...job, ...partial }).some((p) => /jobLocation/.test(p)));
});

test("llms.txt section order does not depend on the order of the pages", () => {
  const sections = (routes) => generate(routes.map((route) => ({ route, title: route, robots: null })), { name: "x", siteUrl: "https://example.com" }).match(/^## .*/gm);
  const expected = ["## Pages", "## Blog", "## Zeta"];
  for (const routes of [["/blog/a", "/", "/zeta/a"], ["/zeta/a", "/blog/a", "/"], ["/", "/zeta/a", "/blog/a"]]) assert.deepEqual(sections(routes), expected);
});

test('robots "none" is treated as noindex', () => {
  const p = (robots) => ({ route: "/", robots, title: null, canonicals: [], jsonld: [] });
  assert.deepEqual(checkPage(p("none"), DEFAULTS), []);
  assert.deepEqual(checkPage(p("NOFOLLOW, None"), DEFAULTS), []);
  assert.ok(checkPage(p("max-image-preview:none"), DEFAULTS).length > 0);
  assert.equal(generate([p("none")].map((x) => ({ ...x, title: "t" })), { name: "x", siteUrl: "https://example.com" }), "# x\n");
});

test("contrast never shows a failing ratio rounded up to the threshold", () => {
  const r = passes("#1b8577", "#ffffff");
  assert.equal(r.passed, false);
  assert.ok(r.ratio < r.need, String(r.ratio));
  assert.equal(passes("#000000", "#ffffff").ratio, 21);
  assert.equal(passes("rgb(0, 0, 0)", "rgb(255, 255, 255)").ratio, 21);
});
