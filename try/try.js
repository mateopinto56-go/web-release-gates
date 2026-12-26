// Runs the tool's own lib/rules.js and lib/html.js. scripts/build-try.sh copies them here with parse5.
import { parsePage } from "./lib/html.js";
import { DEFAULTS, checkSite, isNoindex } from "./lib/rules.js";
const form = document.getElementById("form"), input = document.getElementById("in"), out = document.getElementById("out");
form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!input.value.trim()) { out.textContent = "Paste the HTML of a page first."; input.focus(); return; }
  const page = { route: "/", ...parsePage(input.value) };
  const problems = checkSite([page], DEFAULTS);
  out.textContent = isNoindex(page.robots) ? "SKIPPED: the page asks not to be indexed (noindex)"
    : problems.length ? [...problems.map((p) => `FAIL [${p.rule}] ${p.message}`), `${problems.length} problem(s)`].join("\n") : "OK: no problems found";
});
