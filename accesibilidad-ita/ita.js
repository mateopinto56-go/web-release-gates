// Checks the pasted page with axe-core in a frame that cannot run its scripts or reach the network.
import { hasTags, selectExample } from "../try/paste.js";
import { clean, report, rules } from "./questions.js";
const $ = (id) => document.getElementById(id);
const make = (name, className, ...inside) => { const e = Object.assign(document.createElement(name), { className }); e.append(...inside); return e; };
const here = new URL(".", import.meta.url).href;
let frame, page, late;

function start(html) {
  page = new DOMParser().parseFromString(html, "text/html");
  const copy = clean(page), add = (name, attrs) => { const e = copy.createElement(name); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  copy.head.prepend(
    add("meta", { "http-equiv": "Content-Security-Policy", content: `default-src 'none'; style-src 'unsafe-inline'; script-src ${here}` }),
    add("script", { src: `${here}axe/axe.min.js` }),
    add("script", { src: `${here}inside.js`, "data-ids": Object.keys(rules).join(" ") }),
  );
  frame?.remove();
  frame = Object.assign(document.createElement("iframe"), { className: "work", title: "La página que se está revisando", tabIndex: -1, srcdoc: `<!doctype html>${copy.documentElement.outerHTML}` });
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("aria-hidden", "true");
  document.body.append(frame);
  clearTimeout(late);
  late = setTimeout(() => done({ error: "late" }), 30000);
}

const item = ({ text, count, html }) => make("li", "", text, ...count > 1 ? [` Pasa ${count} veces.`] : [], ...html ? [make("code", "", html)] : []);
function done({ violations, error }) {
  clearTimeout(late);
  frame.remove();
  $("go").disabled = false;
  if (error) { $("sum").textContent = "No se pudo revisar esta página. Prueba con otra o recarga."; return; }
  const all = report(violations, page), bad = all.filter((q) => q.fix.length).length;
  $("sum").textContent = bad ? `Hay algo que corregir en ${bad} de las 9 preguntas. Las demás todavía hay que mirarlas a mano.` : "No encontré errores de los que se ven en el código. Eso no quiere decir que cumpla: falta mirar a mano las 9 preguntas.";
  $("out").replaceChildren(...all.map(({ letter, ask, byHand, fix, see }) => make("li", fix.length ? "q bad" : "q",
    make("h4", "", `${letter}. ${ask}`),
    make("p", "state", fix.length ? "Hay que corregir" : "Falta mirarla a mano"),
    ...fix.length + see.length ? [make("ul", "", ...[...fix, ...see].map(item))] : [],
    make("p", "hand", make("b", "", "A mano: "), byHand))));
  $("copy").hidden = false;
}
addEventListener("message", (e) => { if (frame && e.source === frame.contentWindow) done(e.data); });

$("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const html = $("in").value, example = html === $("in").defaultValue;
  $("whose").textContent = example ? "Resultado del ejemplo" : "Tu página";
  $("out").replaceChildren();
  $("copy").hidden = true;
  if (!hasTags(html)) { $("sum").textContent = html.trim() ? "Eso no es el código de la página. Cópialo como dice arriba." : "Pega primero el código de una página."; $("in").focus(); return; }
  $("sum").textContent = "Revisando…";
  $("go").disabled = true;
  start(html);
});
$("copy").addEventListener("click", async () => {
  const text = `${$("sum").textContent}\n\n${[...$("out").children].map((q) => q.innerText.replace(/\n{2,}/g, "\n")).join("\n\n")}`;
  try { await navigator.clipboard.writeText(text); $("copy").textContent = "Copiado"; }
  catch { getSelection().selectAllChildren($("out")); } // the browser does not let the page copy: it is selected, ready to copy by hand
});
selectExample($("in"));
$("form").requestSubmit(); // the example is checked at once, so the answer is there to see
