// Runs the tool's own lib/rules.js and lib/html.js. scripts/build-try.sh copies them to /try with parse5.
import { parsePage } from "../try/lib/html.js";
import { isNoindex } from "../try/lib/rules.js";
import { answers } from "./answers.js";
const $ = (id) => document.getElementById(id);
const make = (name, className, ...inside) => { const e = Object.assign(document.createElement(name), { className }); e.append(...inside); return e; };
$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const html = $("in").value;
  if (!html.trim()) { $("out").textContent = "Pega primero el código de una página."; $("in").focus(); return; }
  const page = parsePage(html), hides = [page.robots, page.googlebot].some(isNoindex);
  $("whose").textContent = html === $("in").defaultValue ? "Resultado del ejemplo" : "Tu página";
  $("card").className = hides ? "found none" : "found";
  $("card").replaceChildren(...hides ? [make("p", "", "No sale en Google")] : [
    make("p", "u", URL.canParse(page.canonicals[0]) ? new URL(page.canonicals[0]).host : "tu página"),
    make("p", "t", page.title || "Sin título"),
    make("p", "d", page.description || "Sin descripción: Google pone aquí un trozo de tu página."),
  ]);
  $("card").hidden = false;
  const [first, ...rest] = answers(page, hides);
  $("out").replaceChildren(make("p", "", make("b", "", first)), make("ul", "", ...rest.map(([what, todo]) => make("li", "", make("b", "", what), ` ${todo}`))));
});
$("form").requestSubmit(); // the example is checked at once, so the answer is there to see
