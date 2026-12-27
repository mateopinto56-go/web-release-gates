// Reglas de SEO y accesibilidad básicas. Sin dependencias: tokenizador mínimo con regex.
// LÍMITES: no ejecuta JavaScript (no ve lo que se pinta en el cliente), no valida HTML,
// no resuelve <base>, no sigue enlaces y no comprueba contraste. Ver README.

export const MAX_TITLE = 60;

const ATTR_RE = /([^\s=\/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>=`]+)))?/g;

/** Quita comentarios, <script>, <style> y <template> para no confundir etiquetas de dentro. */
export function limpiar(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->|<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
}

export function atributos(texto) {
  const attrs = {};
  let m;
  ATTR_RE.lastIndex = 0;
  while ((m = ATTR_RE.exec(texto))) {
    const nombre = m[1].toLowerCase();
    if (!(nombre in attrs)) attrs[nombre] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return attrs;
}

/** Devuelve las etiquetas de apertura con nombre dado: [{attrs, index, end}] */
export function etiquetas(html, nombre) {
  const re = new RegExp(`<${nombre}(?=[\\s/>])((?:"[^"]*"|'[^']*'|[^>"'])*)>`, "gi");
  const out = [];
  let m;
  // La barra de autocierre solo cuenta tras espacio o comillas: en `href=/` la barra es el valor.
  while ((m = re.exec(html))) out.push({ attrs: atributos(m[1].replace(/(^|[\s"'])\/$/, "$1")), index: m.index, end: re.lastIndex });
  return out;
}

export function textoPlano(fragmento) {
  return fragmento
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Extrae lo que necesitan las reglas. */
export function analizar(htmlCrudo) {
  const html = limpiar(htmlCrudo);
  // <title> dentro de <svg> es el nombre accesible del gráfico, no el título de la página.
  const t = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html.replace(/<svg\b[\s\S]*?<\/svg\s*>/gi, ""));
  const title = t ? textoPlano(t[1]) : null;
  const metas = etiquetas(html, "meta");
  const meta = (n) => metas.find((x) => (x.attrs.name || "").toLowerCase() === n);
  const descripcion = meta("description");
  const robots = metas.filter((x) => /^robots$/i.test(x.attrs.name || "")).map((x) => (x.attrs.content || "").trim());
  const htmlTag = etiquetas(html, "html")[0];
  const canonicales = etiquetas(html, "link").filter((x) => /(^|\s)canonical(\s|$)/i.test(x.attrs.rel || ""));
  const h1 = (html.match(/<h1(?=[\s/>])/gi) || []).length;
  const imagenes = etiquetas(html, "img");
  const enlaces = [];
  const reA = /<a(?=[\s/>])((?:"[^"]*"|'[^']*'|[^>"'])*)>([\s\S]*?)<\/a\s*>/gi;
  let m;
  while ((m = reA.exec(html))) {
    const attrs = atributos(m[1]);
    if (!("href" in attrs)) continue; // un <a> sin href no es un enlace
    const interior = m[2];
    const imgAlt = etiquetas(interior, "img").some((i) => (i.attrs.alt || "").trim() !== "");
    const nombre =
      textoPlano(interior) !== "" ||
      (attrs["aria-label"] || "").trim() !== "" ||
      (attrs["aria-labelledby"] || "").trim() !== "" ||
      (attrs.title || "").trim() !== "" ||
      imgAlt;
    enlaces.push({ href: attrs.href, conNombre: nombre });
  }
  return {
    title,
    descripcion: descripcion ? (descripcion.attrs.content || "").trim() : null,
    robots: robots.length ? robots.join(",") : null,
    lang: htmlTag ? (htmlTag.attrs.lang || "").trim() : null,
    tieneHtml: Boolean(htmlTag),
    canonicales: canonicales.map((c) => (c.attrs.href || "").trim()).filter(Boolean),
    h1,
    imagenesSinAlt: imagenes.filter((i) => !("alt" in i.attrs)).length,
    enlacesSinTexto: enlaces.filter((e) => !e.conNombre).length,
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
