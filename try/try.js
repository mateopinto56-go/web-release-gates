// Runs the tool's own lib/rules.js and lib/html.js. scripts/build-try.sh copies them here with parse5.
import { parsePage } from "./lib/html.js";
import { DEFAULTS, checkSite, notIndexed } from "./lib/rules.js";
import { hasTags, selectExample } from "./paste.js";
const form = document.getElementById("form"), input = document.getElementById("in"), out = document.getElementById("out");
form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!input.value.trim()) { out.textContent = "Paste the HTML of a page first."; input.focus(); return; }
  if (!hasTags(input.value)) { out.textContent = "That is not the HTML of a page: it has no tags."; input.focus(); return; }
  const page = { route: "/", ...parsePage(input.value) };
  const problems = checkSite([page], DEFAULTS);
  const why = notIndexed(page);
  out.textContent = why ? `SKIPPED: ${why === "noindex" ? "the page asks not to be indexed (noindex)" : "the page only sends visitors to another address (meta refresh)"}`
    : problems.length ? [...problems.map((p) => `FAIL [${p.rule}] ${p.message}`), `${problems.length} problem(s)`].join("\n") : "OK: no problems found";
});
selectExample(input);
form.requestSubmit(); // the example is checked at once, so the answer is there to see
