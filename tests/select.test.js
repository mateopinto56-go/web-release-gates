import test from "node:test";
import assert from "node:assert/strict";
import { parsePage } from "../lib/html.js";

const read = (html) => { const p = parsePage(html); return { h1: p.h1, imagesWithoutAlt: p.imagesWithoutAlt }; };

test("images and headings inside a <select> are checked, as current browsers show them", () => {
  assert.deepEqual(read('<h1>One</h1><select><option><img src="flag.svg">Spain</option><option><h1>Two</h1></option></select><img src="after.png">'), { h1: 2, imagesWithoutAlt: 2 });
});

test("a <select> that is never closed does not hide the rest of the page", () => {
  assert.deepEqual(read("<select><h1>One"), { h1: 1, imagesWithoutAlt: 0 });
  assert.deepEqual(read('<h1>One</h1><select><option>Spain<div><h1>Two</h1><img src="big.png"></div><p><img src="last.png">'), { h1: 2, imagesWithoutAlt: 2 });
});

test("a <select> inside a <template> is read too, also when nothing is closed", () => {
  assert.deepEqual(read('<select><template><select><option><img src="a.png"></select></template></select>'), { h1: 0, imagesWithoutAlt: 1 });
  assert.deepEqual(read('<template><select><option><h1>One</h1><img src="a.png">'), { h1: 1, imagesWithoutAlt: 1 });
});

test("byte-order mark, CRLF and capitals do not move the <select>", () => {
  assert.deepEqual(read('\ufeff<!doctype html>\r\n<p>\u{1f600}</p>\r\n<SELECT\r\n name=a><option><img src="a.png"></SELECT >\r\n<h1>One</h1>'), { h1: 1, imagesWithoutAlt: 1 });
});
