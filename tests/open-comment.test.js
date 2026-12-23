import test from "node:test";
import assert from "node:assert/strict";
import { parsePage } from "../lib/html.js";

// In these tags the text ends at the closing tag, so a "<!--" that is not closed there must not hide what follows.
const REST = '<h1>Two</h1><img src="x.png">';
const read = (html) => { const p = parsePage("<h1>One</h1>" + html); return { h1: p.h1, imagesWithoutAlt: p.imagesWithoutAlt }; };

for (const comment of ["<!-- track ", "<!--[if IE]>"])
  test(`"${comment.trim()}" not closed inside a <noscript> does not hide what follows`, () => {
    assert.deepEqual(read(`<noscript>${comment}</noscript>${REST}`), { h1: 2, imagesWithoutAlt: 1 });
  });

for (const tag of ["style", "title", "iframe", "xmp", "noembed", "noframes", "noscript"])
  test(`"<!--" not closed in a <${tag}> inside a <select> does not hide what follows`, () => {
    assert.deepEqual(read(`<select><${tag}><!-- x </${tag}><option>A</option></select>${REST}`), { h1: 2, imagesWithoutAlt: 1 });
  });

test("the markup of a <noscript> is still read, and its comments are still left out", () => {
  assert.deepEqual(read('<noscript><img src="pixel.gif"><!-- <img src="old.gif"> --><noscript><img src="b.gif"></noscript>' + REST), { h1: 2, imagesWithoutAlt: 3 });
  assert.deepEqual(read(`<noscript><select><option><img src="flag.svg"></select>${REST}`), { h1: 2, imagesWithoutAlt: 2 }); // never closed
});
