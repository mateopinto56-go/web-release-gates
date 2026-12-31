// The nine questions about the web page in the ITA, the yearly form of the Procuraduría of Colombia, and what axe-core can say about each one.
// The questions are in Anexo Técnico 1 of its 2026 form, which follows Resolución 1519 de 2020. tests/ita.test.js checks that every WCAG A and AA rule of axe-core is here.
const NAME = "Este elemento no dice qué es. Ponle un texto o un aria-label.";

export const questions = [
  ["a", "¿Las imágenes tienen texto alternativo?", "Lee cada texto alternativo: tiene que contar lo que se ve. «foto1.jpg» no sirve, y una imagen de adorno lleva alt=\"\"."],
  ["b", "¿Los videos tienen subtítulos, audiodescripción y guion?", "Abre cada video y mira si tiene subtítulos escritos por alguien. Los automáticos se equivocan."],
  ["c", "¿La letra mide 12 puntos o más, contrasta y se amplía al 200 %?", "Amplía al 200 % con Ctrl y +, y mira que nada se corte. Después, en Chrome, oprime Ctrl + Shift + C y pasa el mouse por un texto: sale su tamaño, que debe ser de 16 px (12 puntos) o más, y su contraste, de 4,5 o más."],
  ["d", "¿El código y los enlaces están ordenados, y hay buscador?", "Lee solo los títulos y los enlaces, sin lo demás. Tienen que entenderse: «clic aquí» no dice a dónde lleva."],
  ["e", "¿Los formularios explican qué hay que escribir?", "Envía el formulario vacío. El error tiene que decir qué campo falta con palabras, no solo en rojo."],
  ["f", "¿Se puede recorrer con la tecla Tab, en orden y viendo dónde vas?", "Suelta el mouse y recorre la página con Tab. Tienes que ver siempre dónde estás y poder salir de cada menú."],
  ["g", "¿Se puede parar lo que se mueve, parpadea o tiene tiempo?", "Si la portada tiene un carrusel, busca su botón de pausa. Si una sesión se vence, tiene que avisar antes."],
  ["h", "¿Está en español claro?", "Dale un trámite a alguien de fuera de la entidad y pídele que te cuente qué tiene que hacer."],
  ["i", "¿Los documentos (PDF, Word, Excel) son accesibles?", "Abre un PDF e intenta seleccionar una frase. Si no puedes, es una foto, y un lector de pantalla no la lee."],
];

// axe rule: the question it answers and what to do
export const rules = {
  "image-alt": ["a", "Una imagen no tiene texto alternativo. Cuenta lo que se ve en alt, o pon alt=\"\" si es un adorno."],
  "input-image-alt": ["a", "Un botón hecho con una imagen no dice qué hace. Escríbelo en su alt."],
  "area-alt": ["a", "Una zona de un mapa de imagen no dice a dónde lleva. Escríbelo en su alt."],
  "role-img-alt": ["a", "Un dibujo marcado como imagen no tiene texto. Ponle un aria-label."],
  "svg-img-alt": ["a", "Un dibujo SVG no tiene texto. Ponle un <title> o un aria-label."],
  "object-alt": ["a", "Un <object> no tiene texto alternativo. Escríbelo dentro de la etiqueta."],
  "meta-viewport": ["c", "La página no deja ampliar en el celular. Quita user-scalable y maximum-scale de la etiqueta viewport."],
  "avoid-inline-spacing": ["c", "El espacio entre letras o renglones está fijo, y quien necesita más no puede cambiarlo. Quita el !important."],
  "document-title": ["d", "La página no tiene título. Escríbelo en <title>."],
  "page-has-heading-one": ["d", "No hay un título principal. Ponlo en un <h1>."],
  "heading-order": ["d", "Los títulos se saltan un nivel. Después de un <h2> va un <h3>."],
  "empty-heading": ["d", "Hay un título vacío. Escríbelo o quítalo."],
  "landmark-one-main": ["d", "El contenido principal no está marcado. Ponlo dentro de <main>."],
  "bypass": ["d", "No hay forma de saltarse el menú. Pon títulos, un <main> o un enlace para ir al contenido."],
  "link-name": ["d", "Un enlace no tiene texto. Si es un icono, ponle un aria-label que diga a dónde lleva."],
  "button-name": ["d", "Un botón no tiene texto. Si es un icono, ponle un aria-label que diga qué hace."],
  "input-button-name": ["d", "Un botón no dice qué hace. Escríbelo en su value."],
  "label-content-name-mismatch": ["d", "Un botón o un enlace muestra un texto y al lector de pantalla le dice otro. Que su aria-label empiece por lo que se ve."],
  "summary-name": ["d", "Un desplegable no tiene texto. Escríbelo en su <summary>."],
  "list": ["d", "Una lista está mal armada. Dentro de <ul> y <ol> solo van <li>."],
  "listitem": ["d", 'Un <li> está fuera de una lista, o su <ul> tiene otro role. Ponlo en un <ul> o un <ol>, o escríbele role="presentation".'],
  "definition-list": ["d", "Una lista de definiciones está mal armada. Dentro de <dl> van <dt> y <dd>, en ese orden."],
  "dlitem": ["d", "Hay un <dt> o un <dd> suelto. Ponlo dentro de un <dl>."],
  "td-headers-attr": ["d", "Una celda dice en headers un encabezado que no está en su tabla. Corrige ese id."],
  "th-has-data-cells": ["d", "Un encabezado de una tabla no tiene celdas. Usa <th> solo para los encabezados, con scope."],
  "frame-title": ["d", "Un contenido insertado, como un mapa o un video, no dice qué es. Ponle title a su <iframe>."],
  "frame-title-unique": ["d", "Dos contenidos insertados tienen el mismo title. Que cada uno diga lo que es."],
  "nested-interactive": ["d", "Hay un botón o un enlace dentro de otro. Sepáralos."],
  "duplicate-id-aria": ["d", "Dos elementos tienen el mismo id, y el lector de pantalla los confunde. Deja uno por elemento."],
  "aria-allowed-attr": ["d", "Un elemento lleva un atributo ARIA que no va con lo que es. Quítalo."],
  "aria-braille-equivalent": ["d", "Un elemento tiene texto para braille y no para la voz. Ponle también un aria-label."],
  "aria-conditional-attr": ["d", "Un atributo ARIA contradice al elemento, como aria-checked en una casilla normal. Quítalo."],
  "aria-deprecated-role": ["d", "Un role ya no se usa. Cámbialo por el que lo reemplaza o quítalo."],
  "aria-prohibited-attr": ["d", "Un elemento sin role, como un <div>, lleva un aria-label, y muchos lectores de pantalla no lo leen. Escribe ese texto en la página o ponle un role."],
  "aria-required-attr": ["d", "A un elemento con role le falta un atributo obligatorio, como aria-checked en una casilla. Ponlo."],
  "aria-required-children": ["d", "Un elemento dice que es una lista, un menú o unas pestañas, y por dentro no lo es. Ponles a sus partes el role que falta, como role=\"tab\", o quítale el suyo."],
  "aria-required-parent": ["d", "Una parte de una lista, un menú o unas pestañas está fuera de su grupo. Ponla dentro del elemento que lleva el role del grupo."],
  "aria-roles": ["d", "Un role no existe o está mal escrito. Corrígelo o quítalo."],
  "aria-valid-attr": ["d", "Un atributo ARIA no existe o está mal escrito. Corrígelo o quítalo."],
  "aria-valid-attr-value": ["d", "Un atributo ARIA tiene un valor que no sirve, como el id de algo que no está en la página. Corrígelo."],
  "aria-hidden-body": ["d", "La página entera está escondida para los lectores de pantalla. Quita aria-hidden de <body>."],
  "aria-command-name": ["d", NAME], "aria-meter-name": ["d", NAME], "aria-progressbar-name": ["d", NAME], "aria-tab-name": ["d", NAME], "aria-tooltip-name": ["d", NAME],
  "label": ["e", "Un campo no dice qué hay que escribir. Ponle un <label>: el texto gris de adentro desaparece al escribir."],
  "select-name": ["e", "Una lista desplegable no dice qué se elige. Ponle un <label>."],
  "form-field-multiple-labels": ["e", "Un campo tiene varios <label>. Deja uno solo."],
  "autocomplete-valid": ["e", "El autocompletado de un campo está mal escrito. Usa un valor válido, como name o email."],
  "aria-input-field-name": ["e", "Un campo no dice qué hay que escribir. Ponle un aria-label."],
  "aria-toggle-field-name": ["e", "Una casilla no dice qué se marca. Ponle un aria-label."],
  "tabindex": ["f", "Un tabindex mayor que 0 cambia el orden de la tecla Tab. Quítalo."],
  "skip-link": ["f", "El enlace para saltar al contenido no lleva a ninguna parte. Revisa el id al que apunta."],
  "aria-hidden-focus": ["f", "La tecla Tab llega a algo escondido para los lectores de pantalla. Quita aria-hidden o sácalo del recorrido."],
  "scrollable-region-focusable": ["f", "A una zona con barra de desplazamiento no se llega con el teclado. Ponle tabindex=\"0\"."],
  "server-side-image-map": ["f", "Un mapa de imagen solo funciona con el mouse. Cámbialo por enlaces."],
  "blink": ["g", "Hay texto que parpadea. Quita <blink>."],
  "marquee": ["g", "Hay texto que se mueve y no se puede parar. Quita <marquee>."],
  "html-has-lang": ["h", "La página no dice en qué idioma está. Escribe <html lang=\"es\">."],
  "html-lang-valid": ["h", "El idioma de la página está mal escrito. Escribe <html lang=\"es\">."],
  "html-xml-lang-mismatch": ["h", "La página dice dos idiomas distintos. Deja el mismo en lang y en xml:lang."],
  "valid-lang": ["h", "Un trozo de la página dice un idioma que no existe. Corrige su lang."],
};

// The rules of WCAG A and AA that cannot run on pasted HTML, and why
export const leftOut = {
  "color-contrast": "it needs the CSS files",
  "link-in-text-block": "it needs the CSS files",
  "frame-focusable-content": "it needs the pages inside the iframes",
  "meta-refresh": "clean() takes the tag out, facts() reads it",
  "no-autoplay-audio": "it needs to load the sound, facts() reads the tag",
  "video-caption": "it cannot decide without the video, facts() counts them",
};

const FILM = "video, iframe[src*='youtube'], iframe[src*='youtu.be'], iframe[src*='vimeo']";
const SEARCH = "[type=search], [role=search], search, input[name=s], input[name=q], input[name*=busca i], input[name*=search i], input[id*=busca i], input[id*=search i], input[placeholder*=busca i], a[href*=buscador i]";
const many = (n, one, more) => (n === 1 ? `1 ${one}` : `${n} ${more}`);
const snip = (html) => html.replace(/\s+/g, " ").slice(0, 160);

// What is read straight from the page: [question, "fix" or "see", the text, the elements]
export function facts(root) {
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

// The page without what could run or call other sites, ready for axe
export function clean(root) {
  const copy = root.cloneNode(true);
  const sweep = (part) => {
    for (const e of part.querySelectorAll("script, noscript, base, link, meta[http-equiv]")) e.remove();
    for (const e of part.querySelectorAll("[srcdoc]")) e.removeAttribute("srcdoc"); // a page inside the page, with links of its own
    for (const t of part.querySelectorAll("template")) if (t.content) sweep(t.content); // with shadowrootmode, what it has inside is on the page; in an <svg> it is only a name
  };
  sweep(copy);
  // In the tag itself, "display: none !important" wins over the layer that framed() adds
  for (const e of [copy, copy.querySelector("body")]) for (const p of ["display", "visibility"]) if (e?.style.getPropertyPriority(p)) e.style.removeProperty(p);
  return copy;
}

// What goes in the frame. Our policy is the first thing in the text, before anything that was pasted, so nothing in the page can move it.
// Some pages stay hidden until a script of theirs runs, and here it does not: axe would skip everything. The first layer wins over the !important in their styles
export const framed = (root, here) => `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src ${here}">`
  + `<script src="${here}axe/axe.min.js"></script><script src="${here}inside.js" data-ids="${Object.keys(rules).join(" ")}"></script><style>@layer{html,body{display:block!important;visibility:visible!important}}</style>${clean(root).outerHTML}`;

// One entry for each question: { letter, ask, byHand, fix, see }
export function report(violations, root) {
  const found = facts(root);
  for (const { id, nodes } of violations) {
    const [letter, text] = rules[id], same = found.find((f) => f.letter === letter && f.text === text);
    const html = nodes.map((n) => snip(n.html));
    if (same) same.html.push(...html);
    else found.push({ letter, kind: "fix", text, html });
  }
  return questions.map(([letter, ask, byHand]) => {
    const mine = (kind) => found.filter((f) => f.letter === letter && f.kind === kind);
    return { letter, ask, byHand, fix: mine("fix"), see: mine("see") };
  });
}
