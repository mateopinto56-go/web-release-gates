// Reglas de SEO y accesibilidad básicas. Sin dependencias: tokenizador mínimo que lee la página una sola vez.
// LÍMITES: no ejecuta JavaScript (no ve lo que se pinta en el cliente), no valida HTML,
// no resuelve <base>, no sigue enlaces y no comprueba contraste. Ver README.

export const MAX_TITLE = 60;

// Su contenido es texto hasta su propia etiqueta de cierre, aunque parezca HTML.
const SOLO_TEXTO = new Set(["script", "style", "title", "textarea"]);

/** Dónde acaba lo que casa con `re` (con marca «y») desde `i`. */
function salta(re, html, i) {
  re.lastIndex = i;
  re.exec(html);
  return re.lastIndex;
}

/** Lee los atributos desde `i`: { attrs, fin, sola }, o null si la etiqueta no se cierra nunca. `sola`: acaba en «/>». */
function leerAtributos(html, i) {
  const attrs = {};
  for (;;) {
    const desde = i;
    i = salta(/[\s/]*/y, html, i);
    if (i >= html.length) return null;
    if (html[i] === ">") return { attrs, fin: i + 1, sola: i > desde && html[i - 1] === "/" };
    let fin = salta(/[^\s/>=]*/y, html, i + 1);
    const nombre = html.slice(i, fin).toLowerCase();
    let valor = "";
    i = salta(/\s*/y, html, fin);
    if (html[i] === "=") {
      i = salta(/\s*/y, html, i + 1);
      const comilla = html[i];
      if (comilla === '"' || comilla === "'") {
        fin = html.indexOf(comilla, i + 1);
        if (fin === -1) return null;
        valor = html.slice(i + 1, fin);
        i = fin + 1;
      } else {
        fin = salta(/[^\s>]*/y, html, i);
        valor = html.slice(i, fin);
        i = fin;
      }
    }
    if (!Object.hasOwn(attrs, nombre)) attrs[nombre] = valor;
  }
}

/** Posición de `</nombre` desde `i`, o el final si no está. */
function cierreDe(html, nombre, i) {
  while ((i = html.indexOf("</", i)) !== -1) {
    const fin = i + 2 + nombre.length;
    if (html.slice(i + 2, fin).toLowerCase() === nombre && /[\s/>]/.test(html[fin] ?? "")) return i;
    i += 2;
  }
  return html.length;
}

/** Recorre la página: { texto } o { abre | cierra, attrs }. Los comentarios no salen. */
function* trozos(html) {
  let i = 0;
  let svg = 0; // solo dentro de un <svg> vale «/>» para cerrar
  while (i < html.length) {
    if (html[i] !== "<") {
      let fin = html.indexOf("<", i);
      if (fin === -1) fin = html.length;
      yield { texto: html.slice(i, fin) };
      i = fin;
    } else if (html.startsWith("<!--", i)) {
      const fin = /^-?>/.test(html.slice(i + 4, i + 6)) ? html.indexOf(">", i) + 1 : salta(/--!?>/g, html, i + 4);
      if (!fin) return; // un comentario sin cerrar llega hasta el final
      i = fin;
    } else if (/^<\/?[a-z]/i.test(html.slice(i, i + 3))) {
      const cierra = html[i + 1] === "/";
      const inicio = i + (cierra ? 2 : 1);
      const fin = salta(/[^\s/>]*/y, html, inicio);
      const nombre = html.slice(inicio, fin).toLowerCase();
      const leido = leerAtributos(html, fin);
      if (!leido) return;
      i = leido.fin;
      yield cierra ? { cierra: nombre } : { abre: nombre, attrs: leido.attrs };
      if (nombre === "svg") svg = Math.max(0, svg + (cierra ? -1 : 1));
      if (!cierra && svg && leido.sola) {
        if (nombre === "svg") svg -= 1;
        yield { cierra: nombre };
      } else if (!cierra && SOLO_TEXTO.has(nombre)) {
        const hasta = cierreDe(html, nombre, i);
        if (nombre === "title" || nombre === "textarea") yield { texto: html.slice(i, hasta) };
        i = hasta;
      }
    } else if (/^<[!?/]/.test(html.slice(i, i + 2))) {
      const fin = html.indexOf(">", i);
      if (fin === -1) return;
      i = fin + 1;
    } else {
      yield { texto: "<" };
      i += 1;
    }
  }
}

function textoPlano(texto) {
  return texto.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
}

/** Extrae lo que necesitan las reglas. */
function analizar(html) {
  const metas = [];
  const canonicales = [];
  let title = null;
  let lang = null;
  let tieneHtml = false;
  let h1 = 0;
  let imagenesSinAlt = 0;
  let enlacesSinTexto = 0;
  let enTitle = false;
  let svg = 0; // <title> dentro de <svg> es el nombre accesible del gráfico, no el título de la página.
  let template = 0; // lo de dentro de <template> no se pinta
  let enlace = null; // el <a href> abierto: { conNombre }
  const cierraEnlace = () => {
    if (enlace && !enlace.conNombre) enlacesSinTexto += 1;
    enlace = null;
  };
  const con = (v) => (v ?? "").trim() !== "";
  for (const { texto, abre, cierra, attrs } of trozos(String(html))) {
    if (abre === "template") template += 1;
    else if (cierra === "template") template = Math.max(0, template - 1);
    if (template) continue;
    if (texto !== undefined) {
      if (enTitle) title = textoPlano(texto);
      else if (enlace && !enlace.conNombre) enlace.conNombre = textoPlano(texto) !== "";
    } else if (cierra) {
      if (cierra === "title") enTitle = false;
      else if (cierra === "svg") svg = Math.max(0, svg - 1);
      else if (cierra === "a") cierraEnlace();
    } else if (abre === "title") {
      if (!svg && title === null) {
        title = "";
        enTitle = true;
      }
    } else if (abre === "svg") svg += 1;
    else if (abre === "html" && !tieneHtml) {
      tieneHtml = true;
      lang = (attrs.lang ?? "").trim();
    } else if (abre === "meta") metas.push(attrs);
    else if (abre === "link") {
      if ((attrs.rel ?? "").toLowerCase().split(/\s/).includes("canonical") && con(attrs.href)) canonicales.push(attrs.href.trim());
    } else if (abre === "h1") h1 += 1;
    else if (abre === "img") {
      if (!("alt" in attrs)) imagenesSinAlt += 1;
      else if (enlace && con(attrs.alt)) enlace.conNombre = true;
    } else if (abre === "a") {
      cierraEnlace(); // un <a> no puede ir dentro de otro
      // un <a> sin href no es un enlace
      if ("href" in attrs) enlace = { conNombre: con(attrs["aria-label"]) || con(attrs["aria-labelledby"]) || con(attrs.title) };
    }
  }
  cierraEnlace();
  const de = (n) => metas.filter((a) => (a.name ?? "").toLowerCase() === n).map((a) => (a.content ?? "").trim());
  const robots = de("robots");
  return {
    title,
    descripcion: de("description")[0] ?? null,
    robots: robots.length ? robots.join(",") : null,
    lang,
    canonicales,
    h1,
    imagenesSinAlt,
    enlacesSinTexto,
  };
}

const error = "error";
const aviso = "warning";

/** Cada regla: id, severidad y comprueba(datos, opciones) -> mensaje | null */
export const REGLAS = [
  { id: "title-ausente", severidad: error, comprueba: (d) => (!d.title ? "Falta la etiqueta <title> o está vacía." : null) },
  {
    id: "title-largo",
    severidad: aviso,
    comprueba: (d) => (d.title && d.title.length > MAX_TITLE ? `El <title> tiene ${d.title.length} caracteres (más de ${MAX_TITLE}); Google puede recortarlo.` : null),
  },
  { id: "description-ausente", severidad: aviso, comprueba: (d) => (!d.descripcion ? "Falta <meta name=\"description\"> o está vacía." : null) },
  { id: "lang-ausente", severidad: error, comprueba: (d) => (!d.lang ? "Falta el atributo lang en <html> (lectores de pantalla y buscadores lo usan)." : null) },
  { id: "h1-ausente", severidad: error, comprueba: (d) => (d.h1 === 0 ? "No hay ningún <h1>." : null) },
  { id: "h1-multiple", severidad: aviso, comprueba: (d) => (d.h1 > 1 ? `Hay ${d.h1} etiquetas <h1>; lo recomendable es una sola.` : null) },
  { id: "img-sin-alt", severidad: error, comprueba: (d) => (d.imagenesSinAlt > 0 ? `${d.imagenesSinAlt} imagen(es) <img> sin atributo alt (usa alt="" si es decorativa).` : null) },
  { id: "enlace-sin-texto", severidad: error, comprueba: (d) => (d.enlacesSinTexto > 0 ? `${d.enlacesSinTexto} enlace(s) sin texto accesible (sin texto, aria-label, title ni imagen con alt).` : null) },
  { id: "canonical-ausente", severidad: aviso, comprueba: (d) => (d.canonicales.length === 0 ? "Falta <link rel=\"canonical\">." : null) },
  {
    id: "noindex",
    severidad: aviso,
    comprueba: (d, o) => (o.produccion !== false && d.robots && /(^|[\s,])(noindex|none)([\s,]|$)/i.test(d.robots) ? "La página tiene meta robots noindex: no aparecerá en buscadores. ¿Es intencionado en producción?" : null),
  },
];

/** Audita un HTML y devuelve hallazgos [{regla, severidad, mensaje}] */
export function auditarHtml(html, opciones = {}) {
  const datos = analizar(html);
  const out = [];
  for (const r of REGLAS) {
    const mensaje = r.comprueba(datos, opciones);
    if (mensaje) out.push({ regla: r.id, severidad: r.severidad, mensaje });
  }
  return out;
}
