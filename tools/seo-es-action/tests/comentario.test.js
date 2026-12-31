import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { symlinkSync, writeFileSync } from "node:fs";
import { mkdtempSync } from "../../../tests/tmp.js";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { publicarComentario } from "../src/comentario.js";
import { MARCADOR } from "../src/informe.js";
import { ejecutar } from "../src/index.js";

/** fetch falso: registra llamadas y responde según un guion. NUNCA toca la red. */
function falso(respuestas) {
  const llamadas = [];
  const fn = async (url, op = {}) => {
    llamadas.push({ url, metodo: op.method, cuerpo: op.body ? JSON.parse(op.body) : null, auth: op.headers?.Authorization });
    const r = respuestas.shift();
    if (!r) throw new Error("llamada inesperada: " + url);
    return { status: r.status, json: async () => r.json };
  };
  fn.llamadas = llamadas;
  return fn;
}
const datos = { token: "tok", repo: "o/r", numero: 7, cuerpo: `${MARCADOR}\nhola` };

test("crea el comentario si no existe ninguno suyo", async () => {
  const f = falso([{ status: 200, json: [{ id: 1, body: "otro" }] }, { status: 201, json: { id: 99 } }]);
  const r = await publicarComentario({ ...datos, fetch: f });
  assert.deepEqual(r, { accion: "creado", id: 99 });
  assert.equal(f.llamadas[0].metodo, "GET");
  assert.match(f.llamadas[0].url, /api\.github\.com\/repos\/o\/r\/issues\/7\/comments/);
  assert.equal(f.llamadas[1].metodo, "POST");
  assert.equal(f.llamadas[1].cuerpo.body, datos.cuerpo);
  assert.equal(f.llamadas[1].auth, "Bearer tok");
});

test("actualiza (PATCH) el comentario existente en vez de duplicar", async () => {
  const f = falso([{ status: 200, json: [{ id: 5, body: `${MARCADOR}\nviejo` }] }, { status: 200, json: { id: 5 } }]);
  const r = await publicarComentario({ ...datos, fetch: f });
  assert.deepEqual(r, { accion: "actualizado", id: 5 });
  assert.equal(f.llamadas.length, 2);
  assert.equal(f.llamadas[1].metodo, "PATCH");
  assert.match(f.llamadas[1].url, /\/issues\/comments\/5$/);
});

test("pagina hasta encontrar el comentario", async () => {
  const pagina1 = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, body: "x" }));
  const f = falso([{ status: 200, json: pagina1 }, { status: 200, json: [{ id: 500, body: MARCADOR }] }, { status: 200, json: { id: 500 } }]);
  const r = await publicarComentario({ ...datos, fetch: f });
  assert.equal(r.accion, "actualizado");
  assert.match(f.llamadas[1].url, /page=2/);
});

test("error de la API lanza excepción", async () => {
  const f = falso([{ status: 403, json: {} }]);
  await assert.rejects(publicarComentario({ ...datos, fetch: f }), /403/);
});

function entorno(extra = {}) {
  const dir = mkdtempSync(join(tmpdir(), "seo-es-"));
  const evento = join(dir, "evento.json");
  writeFileSync(evento, JSON.stringify({ pull_request: { number: 3 } }));
  return { INPUT_PATH: join(import.meta.dirname, "..", "ejemplos"), GITHUB_EVENT_PATH: evento, GITHUB_REPOSITORY: "o/r", GITHUB_TOKEN: "t", ...extra };
}

test("ejecutar: comenta en pull_request y falla con errores (fail-on=error)", async () => {
  const f = falso([{ status: 200, json: [] }, { status: 201, json: { id: 1 } }]);
  const logs = [];
  const codigo = await ejecutar({ env: entorno({ "INPUT_FAIL-ON": "error" }), fetch: f, log: (l) => logs.push(l) });
  assert.equal(codigo, 1);
  assert.equal(f.llamadas.length, 2);
  assert.ok(logs.some((l) => l.startsWith("::error file=con-fallos.html")));
});

test("ejecutar: fail-on=never devuelve 0 y comment=false no llama a la API", async () => {
  const f = falso([]);
  const codigo = await ejecutar({ env: entorno({ "INPUT_FAIL-ON": "never", INPUT_COMMENT: "false" }), fetch: f, log: () => {} });
  assert.equal(codigo, 0);
  assert.equal(f.llamadas.length, 0);
});

test("ejecutar: production=false calla el aviso noindex, y sin ponerlo se avisa", async () => {
  const carpeta = mkdtempSync(join(tmpdir(), "seo-es-"));
  writeFileSync(join(carpeta, "index.html"), '<html lang="es"><head><title>T</title><meta name="description" content="D"><link rel="canonical" href="https://x.es/"><meta name="robots" content="noindex"></head><body><h1>T</h1></body></html>');
  for (const [production, avisa] of [[undefined, true], ["true", true], [" False ", false]]) {
    const dichos = [];
    await ejecutar({ env: { INPUT_PATH: carpeta, INPUT_COMMENT: "false", INPUT_PRODUCTION: production }, log: (l) => dichos.push(l) });
    assert.equal(dichos.some((l) => l.includes("title=noindex")), avisa, String(production));
  }
});

test("ejecutar: fuera de pull_request no publica", async () => {
  const f = falso([]);
  const codigo = await ejecutar({ env: entorno({ GITHUB_EVENT_PATH: "/no/existe.json", "INPUT_FAIL-ON": "never" }), fetch: f, log: () => {} });
  assert.equal(codigo, 0);
  assert.equal(f.llamadas.length, 0);
});

test("ejecutar: fallo de la API solo avisa, no cambia el código", async () => {
  const f = falso([{ status: 500, json: {} }]);
  const logs = [];
  const codigo = await ejecutar({ env: entorno({ "INPUT_FAIL-ON": "never" }), fetch: f, log: (l) => logs.push(l) });
  assert.equal(codigo, 0);
  assert.ok(logs.some((l) => l.includes("No se pudo publicar")));
});

test("ejecutar: fail-on inválido", async () => {
  const codigo = await ejecutar({ env: entorno({ "INPUT_FAIL-ON": "zzz" }), fetch: falso([]), log: () => {} });
  assert.equal(codigo, 1);
});

test("carpeta sin HTML: falla y lo dice", async () => {
  const carpeta = mkdtempSync(join(tmpdir(), "seo-es-"));
  const dichos = [];
  const env = { INPUT_PATH: carpeta, INPUT_COMMENT: "false" };
  assert.equal(await ejecutar({ env, log: (t) => dichos.push(t) }), 1);
  assert.match(dichos.join("\n"), /no se auditó nada/);
  assert.equal(await ejecutar({ env: { ...env, "INPUT_FAIL-ON": "never" }, log: () => {} }), 0);
});

test("lanzada por un enlace simbólico también audita", () => {
  const carpeta = mkdtempSync(join(tmpdir(), "seo-es-"));
  symlinkSync(fileURLToPath(new URL("..", import.meta.url)), join(carpeta, "accion"));
  const ejemplos = fileURLToPath(new URL("../ejemplos", import.meta.url));
  const r = spawnSync("node", [join(carpeta, "accion/src/index.js")], { env: { PATH: process.env.PATH, INPUT_PATH: ejemplos, INPUT_COMMENT: "false" }, encoding: "utf8" });
  assert.equal(r.status, 1, r.stdout);
  assert.match(r.stdout, /página\(s\)/);
});

test("un informe enorme se recorta y no se toca un comentario que solo cita el marcador", async () => {
  const pedidos = [];
  const fetchFalso = async (url, o) => {
    pedidos.push(o);
    return o.method === "GET" ? { status: 200, json: async () => [{ id: 7, body: `> ${MARCADOR}` }] } : { status: 201, json: async () => ({ id: 8 }) };
  };
  const cuerpo = MARCADOR + "\n### pagina\n".repeat(9000);
  const r = await publicarComentario({ fetch: fetchFalso, token: "x", repo: "a/b", numero: 1, cuerpo });
  assert.deepEqual(r, { accion: "creado", id: 8 });
  assert.ok(JSON.parse(pedidos.at(-1).body).body.length < 65536);
});
