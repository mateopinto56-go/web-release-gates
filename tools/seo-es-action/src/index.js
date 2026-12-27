import { appendFileSync, existsSync, readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { auditarCarpeta, contar, debeFallar, formatoComentario } from "./informe.js";
import { publicarComentario } from "./comentario.js";

/**
 * Ejecuta la acción. Todo lo externo se inyecta (env, fetch, log) para poder probarla sin red.
 * Devuelve el código de salida.
 */
export async function ejecutar({ env = process.env, fetch: fetchFn = globalThis.fetch, log = console.log } = {}) {
  const ruta = env["INPUT_PATH"] || "dist";
  const failOn = (env["INPUT_FAIL-ON"] || "error").trim();
  const comentar = (env["INPUT_COMMENT"] || "true").trim().toLowerCase() !== "false";
  const produccion = (env["INPUT_PRODUCTION"] || "true").trim().toLowerCase() !== "false";
  const token = env["INPUT_GITHUB-TOKEN"] || env["GITHUB_TOKEN"];

  if (!["error", "warning", "never"].includes(failOn)) {
    log(`::error::Valor de fail-on no válido: "${failOn}" (usa error, warning o never)`);
    return 1;
  }

  const resultados = auditarCarpeta(ruta, { produccion });
  const { errores, avisos, paginas } = contar(resultados);
  log(`seo-es-action: ${paginas} página(s), ${errores} error(es), ${avisos} aviso(s)`);
  for (const r of resultados)
    for (const h of r.hallazgos)
      log(`::${h.severidad === "error" ? "error" : "warning"} file=${r.archivo},title=${h.regla}::${h.mensaje}`);

  const cuerpo = formatoComentario(resultados);
  if (env["GITHUB_STEP_SUMMARY"]) appendFileSync(env["GITHUB_STEP_SUMMARY"], cuerpo);

  if (comentar) {
    let evento = {};
    try {
      evento = JSON.parse(readFileSync(env["GITHUB_EVENT_PATH"], "utf8"));
    } catch {}
    const numero = evento.pull_request?.number;
    if (!numero) {
      log("No es un evento pull_request: no se publica comentario.");
    } else if (!token || !env["GITHUB_REPOSITORY"]) {
      log("::warning::Falta github-token o GITHUB_REPOSITORY: no se publica comentario.");
    } else {
      try {
        const r = await publicarComentario({ fetch: fetchFn, token, repo: env["GITHUB_REPOSITORY"], numero, cuerpo });
        log(`Comentario ${r.accion} (id ${r.id}).`);
      } catch (e) {
        // No tumbamos el job por un fallo al comentar (por ejemplo PR de un fork sin permiso de escritura).
        log(`::warning::No se pudo publicar el comentario: ${e.message}`);
      }
    }
  }

  if (paginas === 0) {
    log("::error::No hay archivos HTML: no se auditó nada.");
    return failOn === "never" ? 0 : 1;
  }
  return debeFallar(resultados, failOn) ? 1 : 0;
}

// import.meta.main no existe en Node 20 ni 22: allí se compara la ruta real, por si se lanza por un enlace o sin «.js».
const lanzado = [process.argv[1], `${process.argv[1]}.js`].some((p) => p && existsSync(p) && realpathSync(p) === fileURLToPath(import.meta.url));
if (import.meta.main ?? lanzado) {
  ejecutar().then((codigo) => { process.exitCode = codigo; }, (e) => {
    console.log(`::error::${e.message}`);
    process.exitCode = 1;
  });
}
