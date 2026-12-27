import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { auditarHtml } from "./reglas.js";

export const MARCADOR = "<!-- seo-es-action -->";

/** Lista recursivamente los .html de una carpeta (ordenados). */
export function listarHtml(raiz) {
  if (!statSync(raiz).isDirectory()) throw new Error(`La ruta no es una carpeta: ${raiz}`);
  return readdirSync(raiz, { recursive: true })
    .map(String)
    .filter((f) => /\.html?$/i.test(f))
    .sort()
    .map((f) => f.split(sep).join("/"));
}

/** Audita todos los HTML de una carpeta. Devuelve [{archivo, hallazgos}] */
export function auditarCarpeta(raiz, opciones = {}) {
  return listarHtml(raiz).map((archivo) => ({
    archivo,
    hallazgos: auditarHtml(readFileSync(join(raiz, archivo), "utf8"), opciones),
  }));
}

export function contar(resultados) {
  let errores = 0;
  let avisos = 0;
  for (const r of resultados)
    for (const h of r.hallazgos) h.severidad === "error" ? errores++ : avisos++;
  return { errores, avisos, paginas: resultados.length };
}

/** fail-on: "error" falla con errores, "warning" falla con errores o avisos, "never" nunca. */
export function debeFallar(resultados, failOn) {
  const { errores, avisos } = contar(resultados);
  if (failOn === "never") return false;
  if (failOn === "warning") return errores + avisos > 0;
  if (failOn === "error") return errores > 0;
  throw new Error(`Valor de fail-on no válido: "${failOn}" (usa error, warning o never)`);
}

const esc = (s) => String(s).replace(/[\\|]/g, "\\$&").replace(/\r?\n/g, " ");

/** Comentario de PR en Markdown, en español. Empieza con el marcador oculto. */
export function formatoComentario(resultados) {
  const { errores, avisos, paginas } = contar(resultados);
  const lineas = [MARCADOR, "## Auditoría SEO y accesibilidad", ""];
  if (paginas === 0) {
    lineas.push("No se encontró ningún archivo HTML en la ruta indicada.");
    return lineas.join("\n") + "\n";
  }
  if (errores + avisos === 0) {
    lineas.push(`Todo en orden: ${paginas} página(s) revisadas, sin problemas.`);
    return lineas.join("\n") + "\n";
  }
  lineas.push(`Se revisaron **${paginas}** página(s): **${errores}** error(es) y **${avisos}** aviso(s).`, "");
  for (const r of resultados) {
    if (r.hallazgos.length === 0) continue;
    lineas.push(`### \`${r.archivo}\``, "", "| Gravedad | Regla | Problema |", "| --- | --- | --- |");
    for (const h of r.hallazgos)
      lineas.push(`| ${h.severidad === "error" ? "Error" : "Aviso"} | \`${h.regla}\` | ${esc(h.mensaje)} |`);
    lineas.push("");
  }
  lineas.push("<sub>Revisión automática básica (sin JavaScript ni contraste). Generado por seo-es-action.</sub>");
  return lineas.join("\n") + "\n";
}

export { relative };
