// Runs the tool's own lib/share.js and lib/html.js. scripts/build-try.sh copies them to /try with parse5.
// The page in Spanish, es/index.html, runs this same file.
import { parsePage } from "../try/lib/html.js";
import { checkImage, checkShare, isAbsolute } from "../try/lib/share.js";
import { hasTags, selectExample } from "../try/paste.js";
import { say as inSpanish } from "./es/say.js";
const say = document.documentElement.lang === "es" ? inSpanish : (text) => text;
const $ = (id) => document.getElementById(id);
const make = (name, ...inside) => { const e = document.createElement(name); e.append(...inside); return e; };
$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const out = $("out");
  $("card").hidden = !hasTags($("in").value);
  if ($("card").hidden) { out.textContent = $("in").value.trim() ? say("That is not the HTML of a page: it has no tags.") : say("Paste the HTML of a page first."); $("whose").textContent = say("Your page"); $("in").focus(); return; }
  const { share } = parsePage($("in").value);
  const problems = checkShare(share), says = (tag) => share[tag]?.content || "";
  const [file] = $("pic").files, picture = file && checkImage(new Uint8Array(await file.arrayBuffer()));
  if (file) problems.push(...picture.problems);
  $("shot").replaceChildren();
  if (!isAbsolute(says("og:image"))) $("shot").textContent = say("no picture");
  else if (file) $("shot").append(Object.assign(new Image(), { alt: "", src: URL.createObjectURL(file) }));
  else $("shot").textContent = say("your picture goes here");
  $("t").textContent = says("og:title") || say("no title");
  $("d").textContent = says("og:description");
  $("u").textContent = URL.canParse(says("og:url")) ? new URL(says("og:url")).host : "";
  $("whose").textContent = $("in").value === $("in").defaultValue ? say("Result of the example") : say("Your page");
  if (problems.length) out.replaceChildren(make("p", make("b", `${problems.length} ${say("to correct")}`)), make("ul", ...problems.map((p) => make("li", make("b", say(p.rule)), `: ${say(p.message)}`))));
  else out.textContent = say("OK: the four tags are right") + (!file ? say(". Add the picture to check its size") : picture.measured ? say(", and the picture too") : say(". This page does not read the size of that kind of picture: it must be 300 pixels wide or more"));
});
$("copy")?.addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("lines").textContent); $("copy").textContent = say("Copied"); }
  catch { getSelection().selectAllChildren($("lines")); } // the browser does not let the page copy: they are selected, ready to copy by hand
});
selectExample($("in"));
$("form").requestSubmit(); // the example is checked at once, so the card and the answer are there to see
