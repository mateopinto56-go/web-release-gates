// The page in Spanish for the nine questions about accessibility of the ITA.
import { test } from "node:test";
import assert from "node:assert/strict";
import axe from "axe-core";
import { JSDOM } from "jsdom";
import { clean, facts, framed, leftOut, questions, report, rules } from "../accesibilidad-ita/questions.js";

const page = (body, html = 'lang="es"', head = "<title>Alcaldía</title>") => `<!doctype html><html ${html}><head>${head}</head><body>${body}</body></html>`;
const root = (html) => new JSDOM(html).window.document.documentElement;
const good = '<main><h1>Paga tu predial</h1><input type="search" aria-label="Buscar"></main>';
async function check(html) {
  const pasted = root(html);
  const { window } = new JSDOM(clean(pasted).outerHTML, { runScripts: "outside-only", pretendToBeVisual: true });
  window.eval(axe.source);
  for (const m of window.document.querySelectorAll("marquee")) m.style.setProperty("overflow", "visible", "important"); // jsdom hides it, as lib/axe.js says; browsers do not
  const { violations } = await window.axe.run({ runOnly: { type: "rule", values: Object.keys(rules) }, iframes: false, preload: false });
  window.close();
  return report(violations, pasted);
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

test("what could run or call another site is taken out of the copy, and the page keeps the rest", () => {
  const pasted = root(page('<script>1</script><noscript><img src="a.gif"></noscript><p>Hola</p>', 'lang="es"', '<base href="https://example.com/"><link rel="preconnect" href="https://example.com"><meta http-equiv="refresh" content="0"><title>A</title>'));
  assert.equal(clean(pasted).outerHTML, '<html lang="es"><head><title>A</title></head><body><p>Hola</p></body></html>');
  assert.equal(pasted.querySelectorAll("script, base, link, meta").length, 4);
  const shadow = root(page('<div><template shadowrootmode="open"><link rel="preconnect" href="https://example.com"><template><script>1</script></template><p>Hola</p></template></div>'));
  assert.equal(clean(shadow).querySelector("div").innerHTML, '<template shadowrootmode="open"><template></template><p>Hola</p></template>');
  const inside = root(page('<iframe title="Mapa" srcdoc="<link rel=preconnect href=https://example.com>"></iframe>'));
  assert.equal(clean(inside).querySelector("body").innerHTML, '<iframe title="Mapa"></iframe>');
});

test("our policy goes before the page, also when a form in it takes the name of the head", () => {
  const html = framed(root(page('<form name="head"></form><form name="documentElement"></form><img src="https://example.com/a.png">')), "https://here/");
  assert.ok(html.startsWith('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src https://here/">'));
  const { document } = new JSDOM(html).window;
  assert.equal(document.querySelector("head").firstElementChild.httpEquiv, "Content-Security-Policy");
  assert.equal(document.querySelector("html").lang, "es");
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

test("the same fault twice is one line with its count", async () => {
  const [a] = await check(page(`${good}<img src="a.jpg"><img src="b.jpg">`));
  assert.deepEqual(a.fix.map((f) => f.html.length), [2]);
  assert.match(a.fix[0].html[0], /^<img src="a.jpg">/);
});
