// Checks the pasted page with axe-core in a frame that cannot run its scripts or reach the network.
import { hasTags, selectExample } from "../try/paste.js";
import { framed, report } from "./questions.js";
const $ = (id) => document.getElementById(id);
const make = (name, className, ...inside) => { const e = Object.assign(document.createElement(name), { className }); e.append(...inside); return e; };
const here = new URL(".", import.meta.url).href;
let frame, page, late;

function start(html) {
  // Not .documentElement: a form with that name in the page would take its place
  page = Reflect.get(Document.prototype, "documentElement", new DOMParser().parseFromString(html, "text/html"));
  frame?.remove();
  frame = Object.assign(document.createElement("iframe"), { className: "work", title: "La página que se está revisando", tabIndex: -1, srcdoc: framed(page, here) });
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("aria-hidden", "true");
  document.body.append(frame);
  clearTimeout(late);
  late = setTimeout(() => done({ error: "late" }), 30000);
}

const code = (html) => make("code", "", html);
const item = ({ text, html: [first, ...rest] }) => make("li", "", text, ...rest.length ? [` Pasa ${rest.length + 1} veces.`] : [], ...first ? [code(first)] : [],
  ...rest.length ? [make("details", "", make("summary", "", rest.length > 1 ? `Ver las otras ${rest.length}` : "Ver la otra"), ...rest.map(code))] : []);
function done({ violations, error }) {
  clearTimeout(late);
  frame?.remove();
  let all;
  try { all = error ? null : report(violations, page); } catch {} // a page so odd that it cannot be read: say it, do not stay at "Revisando…"
  if (!all) { $("sum").textContent = "No se pudo revisar esta página. Prueba con otra o recarga."; return; }
  const bad = all.filter((q) => q.fix.length).length;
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
  $("copy").textContent = "Copiar el resultado";
  if (!hasTags(html)) { $("sum").textContent = html.trim() ? "Eso no es el código de la página. Cópialo como dice arriba." : "Pega primero el código de una página."; $("in").focus(); return; }
  $("sum").textContent = "Revisando…";
  try { start(html); } catch { done({ error: "start" }); }
});
$("copy").addEventListener("click", async () => {
  const shut = $("out").querySelectorAll("details:not([open])"), day = new Date().toLocaleDateString("es-CO", { dateStyle: "long" });
  for (const d of shut) d.open = true; // a closed one is not in innerText
  const text = `Accesibilidad web del ITA, ${day}\n${page.querySelector("title")?.textContent.trim() || "Página sin título"}\n\n${$("sum").textContent}\n\n${[...$("out").children].map((q) => q.innerText.replace(/\n{2,}/g, "\n")).join("\n\n")}`;
  for (const d of shut) d.open = false;
  try { await navigator.clipboard.writeText(text); $("copy").textContent = "Copiado"; }
  catch { getSelection().selectAllChildren($("out")); } // the browser does not let the page copy: it is selected, ready to copy by hand
});
selectExample($("in"));
$("form").requestSubmit(); // the example is checked at once, so the answer is there to see
