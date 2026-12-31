// Runs in the sandboxed frame, the only place where the page that was pasted is read as HTML: takes out what could run or call other sites, checks the rest with axe-core and gives ita.js only data.
// It is not a module: the frame has no origin of its own, and a browser only loads a module there if the server allows every site.
const FILM = "video, iframe[src*='youtube'], iframe[src*='youtu.be'], iframe[src*='vimeo']";
const SEARCH = "[type=search], [role=search], search, input[name=s], input[name=q], input[name*=busca i], input[name*=search i], input[id*=busca i], input[id*=search i], input[placeholder*=busca i], a[href*=buscador i]";
const many = (n, one, more) => (n === 1 ? `1 ${one}` : `${n} ${more}`);
const snip = (html) => html.replace(/\s+/g, " ").slice(0, 160);

// What is read straight from the page: [question, "fix" or "see", the text, the elements]
function facts(root) {
  const all = (css) => [...root.querySelectorAll(css)].filter((e) => !e.closest("noscript")); // nobody with JavaScript sees what is in <noscript>
  const found = [], add = (letter, kind, text, list = []) => found.push({ letter, kind, text, html: list.map((e) => snip(e.outerHTML)) });
  const films = all(FILM), bare = films.filter((v) => v.localName === "video" && !v.querySelector("track[kind=captions], track[kind=subtitles], track:not([kind])"));
  if (films.length) add("b", "see", `Hay ${many(films.length, "video", "videos")}. ${bare.length ? "Alguno no trae archivo de subtítulos (<track>): mira si los lleva dentro." : "Mira que tengan subtítulos."}`);
  if (!all(SEARCH).length) add("d", "see", "No encontré el buscador. Si lo tiene, mira que se llegue a él con el teclado.");
  const loud = all("video[autoplay]:not([muted], [controls]), audio[autoplay]:not([muted], [controls])");
  if (loud.length) add("g", "fix", "Algo puede sonar solo al abrir la página, sin un botón para pararlo. Quita autoplay o ponle controls.", loud);
  const timed = all("meta[http-equiv=refresh i]").filter((m) => parseFloat(m.content) > 0);
  if (timed.length) add("g", "fix", "La página se recarga o cambia sola, sin avisar. Quita esa línea.", timed);
  const lang = root.lang.trim();
  if (/^[a-z]{2,3}(-|$)/i.test(lang) && !/^es(-|$)/i.test(lang)) add("h", "fix", `La página dice que está en otro idioma (${lang}). Si está en español, escribe <html lang="es">.`);
  const files = all("a[href]").filter((a) => /\.(pdf|docx?|xlsx?|pptx?)([?#]|$)/i.test(a.getAttribute("href")));
  if (files.length) add("i", "see", `Hay ${many(files.length, "enlace a un documento", "enlaces a documentos")}. Aquí no se abren.`);
  return found;
}

// Takes out of the page what could run or call other sites
function clean(root) {
  const sweep = (part) => {
    for (const e of part.querySelectorAll("script, noscript, base, link, meta[http-equiv]")) e.remove();
    for (const e of part.querySelectorAll("[srcdoc]")) e.removeAttribute("srcdoc"); // a page inside the page, with links of its own
    for (const t of part.querySelectorAll("template")) {
      if (!t.content) continue; // in an <svg> it is only a name
      sweep(t.content);
      // With shadowrootmode, what it has inside is on the page. A browser does this while it loads a page, and DOMParser does not
      if (t.hasAttribute("shadowrootmode")) try { t.parentNode.attachShadow({ mode: t.getAttribute("shadowrootmode").toLowerCase() }).append(t.content); t.remove(); } catch {} // not every element can have one: there it stays a <template>
    }
  };
  sweep(root);
  // In the tag itself, "display: none !important" wins over the layer of framed()
  for (const e of [root, root.querySelector("body")]) for (const p of ["display", "visibility"]) if (e?.style.getPropertyPriority(p)) e.style.removeProperty(p);
  return root;
}

async function check({ html, ids }) {
  // Not .documentElement: a form with that name in the page would take its place
  const root = Reflect.get(Document.prototype, "documentElement", new DOMParser().parseFromString(html, "text/html"));
  const found = facts(root), title = root.querySelector("title")?.textContent.trim();
  const tag = clean(root).cloneNode().outerHTML.slice(0, -"</html>".length);
  root.querySelector("head").prepend(document.querySelector("style"));
  // The same nodes go in. Written as text and read again, some HTML changes, and a <link> that clean() did not see comes out of it.
  // Our policy came with the first page of the frame, and it stays when its tag goes
  document.documentElement.replaceWith(root);
  await new Promise((done) => setTimeout(done, 100)); // Firefox shows the text inside an <object> when it knows that the file does not load. It took 3 ms, and a slow computer needs more
  const { violations } = await axe.run({ runOnly: { type: "rule", values: ids }, iframes: false, preload: false, resultTypes: ["violations"] });
  return { found, title, violations: violations.map(({ id, nodes }) => ({ id, html: nodes.map((n) => snip(n.html.startsWith(tag) ? tag : n.html)) })) }; // axe-core gives all of a short page, with our <style> in it
}

addEventListener("message", (e) => {
  if (e.source !== parent) return;
  check(e.data).catch((error) => ({ error: String(error) })).then((answer) => parent.postMessage(answer, "*"));
});
