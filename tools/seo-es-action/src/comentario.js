import { MARCADOR } from "./informe.js";

const API = "https://api.github.com";

function cabeceras(token) {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
    "User-Agent": "seo-es-action",
  };
}

async function llamar(fetchFn, url, opciones, esperado) {
  const res = await fetchFn(url, opciones);
  if (!esperado.includes(res.status)) {
    throw new Error(`GitHub respondió ${res.status} en ${opciones.method || "GET"} ${url}`);
  }
  return res.json();
}

/** Busca (paginando) un comentario propio con el marcador oculto. */
export async function buscarComentario({ fetch: fetchFn, token, repo, numero }) {
  for (let pagina = 1; pagina <= 20; pagina++) {
    const url = `${API}/repos/${repo}/issues/${numero}/comments?per_page=100&page=${pagina}`;
    const lista = await llamar(fetchFn, url, { method: "GET", headers: cabeceras(token) }, [200]);
    const hallado = lista.find((c) => typeof c.body === "string" && c.body.startsWith(MARCADOR));
    if (hallado) return hallado;
    if (lista.length < 100) break;
  }
  return null;
}

/** Crea el comentario o actualiza el existente. Devuelve {accion, id}. */
export async function publicarComentario({ fetch: fetchFn, token, repo, numero, cuerpo }) {
  if (!fetchFn) throw new Error("Hay que inyectar fetch");
  // GitHub no admite comentarios de más de 65.536 caracteres.
  if (cuerpo.length > 65000) cuerpo = cuerpo.slice(0, cuerpo.lastIndexOf("\n### ", 65000)) + "\n\nInforme recortado.\n";
  const previo = await buscarComentario({ fetch: fetchFn, token, repo, numero });
  const opciones = { headers: cabeceras(token), body: JSON.stringify({ body: cuerpo }) };
  if (previo) {
    const r = await llamar(fetchFn, `${API}/repos/${repo}/issues/comments/${previo.id}`, { ...opciones, method: "PATCH" }, [200]);
    return { accion: "actualizado", id: r.id };
  }
  const r = await llamar(fetchFn, `${API}/repos/${repo}/issues/${numero}/comments`, { ...opciones, method: "POST" }, [201]);
  return { accion: "creado", id: r.id };
}
