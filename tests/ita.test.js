// The page in Spanish for the nine questions about accessibility of the ITA.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import axe from "axe-core";
import { JSDOM } from "jsdom";
import { framed, leftOut, questions, report, rules } from "../accesibilidad-ita/questions.js";

const page = (body, html = 'lang="es"', head = "<title>Alcaldía</title>") => `<!doctype html><html ${html}><head>${head}</head><body>${body}</body></html>`;
const root = (html) => new JSDOM(html).window.document.documentElement;
const good = '<main><h1>Paga tu predial</h1><input type="search" aria-label="Buscar"></main>';
const inside = readFileSync(new URL("../accesibilidad-ita/inside.js", import.meta.url), "utf8");
// The frame, with its own script. Here the page around it is the frame itself, so window is also its parent
function frame() {
  const { window } = new JSDOM(framed("https://here/"), { runScripts: "outside-only", pretendToBeVisual: true });
  window.eval(inside);
  const send = (html, source = window) => window.dispatchEvent(new window.MessageEvent("message", { source, data: { html, ids: Object.keys(rules) } }));
  return { window, send };
}
const { window: { facts: read, clean } } = frame(), facts = (root) => structuredClone(read(root));
// What the frame answers. look() sees its page before it closes, because jsdom empties it then
async function check(html, look = () => {}) {
  const { window, send } = frame();
  window.eval(axe.source);
  const { run } = window.axe;
  window.axe.run = (options) => {
    for (const m of window.document.querySelectorAll("marquee")) m.style.setProperty("overflow", "visible", "important"); // jsdom hides it, as lib/axe.js says; browsers do not
    return run(options);
  };
  const got = new Promise((done) => window.addEventListener("message", (e) => { if (e.source !== window) done(structuredClone(e.data)); }));
  send(html);
  const data = await got;
  assert.equal(data.error, undefined);
  look(window.document);
  window.close();
  return report(data);
}
const wrong = (all) => all.filter((q) => q.fix.length).map((q) => q.letter).join("");

test("every rule of WCAG A and AA in axe-core answers a question or is left out for a reason", () => {
  const wcag = axe.getRules(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).filter((r) => !r.tags.some((t) => /experimental|deprecated|obsolete/.test(t))).map((r) => r.ruleId);
  assert.ok(wcag.length > 40);
  assert.deepEqual(wcag.filter((id) => !rules[id] === !leftOut[id]), []);
  const known = new Set(axe.getRules().map((r) => r.ruleId)), letters = questions.map(([letter]) => letter);
  assert.equal(letters.join(""), "abcdefghi");
  for (const [id, [letter, text]] of Object.entries(rules)) assert.ok(known.has(id) && letters.includes(letter) && text.endsWith("."), id);
});

test("a page without faults is never said to comply: every question is left to look at by hand", async () => {
  const all = await check(page(good));
  assert.equal(all.length, 9);
  assert.equal(wrong(all), "");
  for (const q of all) assert.ok(q.byHand);
});

for (const [name, letters, html] of [
  ["an image without a text", "a", page(`${good}<img src="a.jpg">`)],
  ["a page that cannot be enlarged", "c", page(good, 'lang="es"', '<title>A</title><meta name="viewport" content="width=device-width, user-scalable=no">')],
  ["a link that is only an icon", "d", page(`${good}<a href="/x"><i></i></a>`)],
  ["no title and no main heading", "d", page("<main><p>Hola</p></main>", 'lang="es"', "")],
  ["a field and a list without a label", "e", page(`${good}<input type="text"><select><option>1</option></select>`)],
  ["a list that is used as tabs", "d", page(`${good}<ul role="tablist"><li><button role="tab">Pagos</button></li></ul>`)],
  ["the Tab key in another order", "f", page(`${good}<a href="/x" tabindex="5">Pagos</a>`)],
  ["text that moves", "g", page(`${good}<marquee>Aviso</marquee>`)],
  ["a page that reloads by itself", "g", page(good, 'lang="es"', '<title>A</title><meta http-equiv="Refresh" content="30">')],
  ["a video that plays with sound", "g", page(`${good}<video autoplay src="a.mp4"></video>`)],
  ["a page in Spanish that says it is in English", "h", page(good, 'lang="en-US"')],
  ["a page without a language", "h", page(good, "")],
  ["two faults of two questions", "ae", page(`${good}<img src="a.jpg"><input type="text">`)],
]) test(`${name}: question ${letters}`, async () => assert.equal(wrong(await check(html)), letters));

test("what only a person can judge is counted and not called a fault", () => {
  const three = root(page('<main><iframe src="https://www.youtube.com/embed/x"></iframe><video src="a.mp4"></video><a href="/a.PDF?v=2">A</a><a href="b.docx">B</a><a href="/pdf">C</a></main>'));
  assert.deepEqual(facts(three).map((f) => f.letter + f.kind), ["bsee", "dsee", "isee"]);
  assert.match(facts(three)[0].text, /2 videos/);
  assert.match(facts(three)[2].text, /2 enlaces a documentos/);
  const still = root(page(`${good}<video autoplay muted src="a.mp4"></video>`, "", '<meta http-equiv="refresh" content="0; url=/new">'));
  assert.deepEqual(facts(still).map((f) => f.letter), ["b"]);
  const without = root(page(`${good}<noscript><video></video><a href="a.pdf">A</a></noscript>`, 'lang="es"', '<noscript><meta http-equiv="refresh" content="5; url=/old"></noscript>'));
  assert.deepEqual(facts(without), []);
  assert.deepEqual(facts(root(page(`${good}<audio autoplay controls src="a.mp3"></audio>`))), []); // it has a button to stop it
});

test("what could run or call another site is taken out of the page, and it keeps the rest", () => {
  const pasted = root(page('<script>1</script><noscript><img src="a.gif"></noscript><p>Hola</p>', 'lang="es"', '<base href="https://example.com/"><link rel="preconnect" href="https://example.com"><meta http-equiv="refresh" content="0"><title>A</title>'));
  assert.equal(clean(pasted).outerHTML, '<html lang="es"><head><title>A</title></head><body><p>Hola</p></body></html>');
  const inner = root(page('<iframe title="Mapa" srcdoc="<link rel=preconnect href=https://example.com>"></iframe>'));
  assert.equal(clean(inner).querySelector("body").innerHTML, '<iframe title="Mapa"></iframe>');
});

test("a <template> with shadowrootmode is part of the page, as in a browser, and it is cleaned too", async () => {
  const pasted = page(`${good}<div><template shadowrootmode="Open"><link rel="preconnect" href="https://example.com"><template><script>1</script></template><p><template shadowrootmode="open"><base href="/x"><img src="a.jpg"></template></p></template><template shadowrootmode="open"></template></div>`);
  assert.equal(wrong(await check(pasted, (document) => {
    const div = document.querySelector("div");
    assert.equal(div.shadowRoot.innerHTML, "<template></template><p></p>");
    assert.equal(div.shadowRoot.querySelector("p").shadowRoot.innerHTML, '<img src="a.jpg">');
    assert.equal(div.innerHTML, '<template shadowrootmode="open"></template>'); // an element has only one, and the second stays as it was
  })), "a");
  assert.equal(wrong(await check(pasted.replace('"Open"', '"closed"'))), ""); // nobody can look inside this one, axe-core neither
});

for (const [name, tag, html] of [
  ["a form inside a form", "link", '<form><math><mtext></form><form><mglyph><style></math><link rel="preconnect" href="https://example.com">'],
  ["a table inside a formula", "meta", '<math><mtext><table><mglyph><style></math><meta http-equiv="refresh" content="0; url=https://example.com">'],
  ["a table and another tag", "link", '<math><mi><table><malignmark><xmp></math><link rel="dns-prefetch" href="https://example.com">'],
]) test(`${name}: what changes when HTML is written and read again does not reach the page`, async () => {
  const pasted = page(good + html);
  assert.ok(root(clean(root(pasted)).outerHTML).querySelector(tag)); // written and read again, it comes back
  await check(pasted, (document) => {
    assert.ok(document.querySelector("h1"));
    assert.equal(document.querySelector("script, base, link, meta"), null);
  });
});

test("the frame only reads what the page around it sends", () => {
  const { window, send } = frame(), { window: other } = new JSDOM("", { url: "https://example.com/" });
  for (const source of [null, other]) send(page(good), source);
  assert.equal(window.document.querySelector("h1"), null);
  send(page(good));
  assert.ok(window.document.querySelector("h1"));
});

test("our policy is in the frame before anything that was pasted, which cannot take the name of its parts", async () => {
  assert.ok(framed("https://here/").startsWith('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src https://here/">'));
  const all = await check(page('<form name="head"></form><form name="documentElement"></form><form name="body"></form><img src="https://example.com/a.png">'), (document) => {
    assert.equal(document.querySelector("head").firstElementChild.localName, "style"); // ours goes first, so its layer wins
    assert.equal(document.querySelector("html").lang, "es");
  });
  assert.match(wrong(all), /^a/);
});

test("an odd page is read too, and a page hidden in its own tag", async () => {
  for (const odd of ["<svg><template><script>1</script></template></svg>", "<math><template></template></math>", '<template><svg><template><link rel="preconnect" href="https://example.com"></template></svg></template>', '<svg><style>a{}</style><a href="b.pdf"></a><video></video></svg>', '<form name="style"><input name="content"><input name="closest"></form>'])
    assert.ok((await check(page(`${good}<img src="a.jpg">${odd}`)))[0].fix.length, odd);
  assert.equal((await check('<!doctype html><html lang="es"><title>A</title><frameset><frame src="a.html"></frameset></html>')).length, 9);
  const hidden = page(`${good}<img src="a.jpg">`).replace("<body>", '<body style="color: red; display: none !important; visibility: hidden !important">');
  assert.equal(clean(root(hidden)).querySelector("body").getAttribute("style"), "color: red; visibility: hidden;"); // the one without !important loses anyway
});

test("a <li> of a list with another role says so", async () => {
  const [, , , d] = await check(page(`${good}<ul role="tablist"><li><button role="tab">Pagos</button></li></ul>`));
  assert.ok(d.fix.some((f) => f.text === rules.listitem[1]));
});

test("a fault of the whole page shows its tag, without the style that we add", async () => {
  const [, , , d] = await check(page("<main><p>Hola</p></main>", 'lang="es" class="a"', ""));
  assert.ok(d.fix.length);
  for (const { html } of d.fix) assert.deepEqual(new Set(html), new Set(['<html lang="es" class="a">']));
});

test("the same fault twice is one line with its count", async () => {
  const [a] = await check(page(`${good}<img src="a.jpg"><img src="b.jpg">`));
  assert.deepEqual(a.fix.map((f) => f.html.length), [2]);
  assert.match(a.fix[0].html[0], /^<img src="a.jpg">/);
});
