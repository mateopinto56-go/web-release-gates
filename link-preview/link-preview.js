// Runs the tool's own lib/share.js and lib/html.js. scripts/build-try.sh copies them next to ../try with parse5.
import { parsePage } from "../try/lib/html.js";
import { checkImage, checkShare, imageSize } from "../try/lib/share.js";
const $ = (id) => document.getElementById(id);
$("form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const out = $("out");
  if (!$("in").value.trim()) { out.textContent = "Paste the HTML of a page first."; $("in").focus(); return; }
  const { share } = parsePage($("in").value);
  const problems = checkShare(share), says = (tag) => share[tag]?.content || "";
  const [file] = $("pic").files;
  $("shot").replaceChildren();
  if (file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    problems.push(...checkImage({ bytes: bytes.length, ...(imageSize(bytes) ?? { width: null }) }));
    const img = Object.assign(new Image(), { alt: "", src: URL.createObjectURL(file) });
    $("shot").append(img);
  } else $("shot").textContent = says("og:image") ? "your picture goes here" : "no picture";
  $("t").textContent = says("og:title") || "no title";
  $("d").textContent = says("og:description");
  $("u").textContent = URL.canParse(says("og:url")) ? new URL(says("og:url")).host : "";
  $("card").hidden = false;
  out.textContent = problems.length ? [...problems.map((p) => `FAIL [${p.rule}] ${p.message}`), `${problems.length} problem(s)`].join("\n")
    : `OK: the four tags are right${file ? ", and the picture too" : ". Add the picture to check its size"}`;
});
