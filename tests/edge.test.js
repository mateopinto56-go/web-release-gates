import test from "node:test";
import assert from "node:assert/strict";
import { checkJsonLd } from "../lib/ai.js";

const ld = (o) => checkJsonLd(JSON.stringify({ "@context": "https://schema.org", ...o }));

test("a required property given as an empty list is reported", () => {
  assert.ok(ld({ "@type": "FAQPage", mainEntity: [] }).some((p) => /mainEntity/.test(p)));
});
