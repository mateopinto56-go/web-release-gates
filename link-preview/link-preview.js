// Runs the tool's own lib/share.js and lib/html.js. scripts/build-try.sh copies them to /try with parse5.
// The page in Spanish, es/index.html, runs this same file.
import { parsePage } from "../try/lib/html.js";
import { checkImage, checkShare, isAbsolute } from "../try/lib/share.js";
import { say as inSpanish } from "./es/say.js";
const say = document.documentElement.lang === "es" ? inSpanish : (text) => text;
const $ = (id) => document.getElementById(id);
$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const out = $("out");
  if (!$("in").value.trim()) { out.textContent = say("Paste the HTML of a page first."); $("in").focus(); return; }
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
  $("card").hidden = false;
  out.textContent = problems.length ? [...problems.map((p) => `${say(`FAIL [${p.rule}]`)} ${say(p.message)}`), `${problems.length} ${say("problem(s)")}`].join("\n")
    : say("OK: the four tags are right") + (!file ? say(". Add the picture to check its size") : picture.measured ? say(", and the picture too") : say(". This page does not read the size of that kind of picture: it must be 300 pixels wide or more"));
});
$("form").requestSubmit(); // the example is checked at once, so the card and the answer are there to see
