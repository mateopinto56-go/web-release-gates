import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { auditarCarpeta, debeFallar, formatoComentario, MARCADOR } from "../src/informe.js";

const ejemplos = join(dirname(fileURLToPath(import.meta.url)), "..", "ejemplos");
const res = auditarCarpeta(ejemplos);
const solo = (archivo) => [res.find((r) => r.archivo === archivo)];

test("ejemplos: bueno sin hallazgos, con-fallos con varios", () => {
  assert.equal(solo("bueno.html")[0].hallazgos.length, 0);
  const reglas = solo("con-fallos.html")[0].hallazgos.map((h) => h.regla);
  for (const r of ["title-largo", "description-ausente", "lang-ausente", "h1-multiple", "img-sin-alt", "enlace-sin-texto", "canonical-ausente", "noindex"])
    assert.ok(reglas.includes(r), r);
});

test("fail-on: error, warning y never", () => {
  const limpio = solo("bueno.html");
  const aviso = [{ archivo: "a.html", hallazgos: [{ regla: "x", severidad: "warning", mensaje: "m" }] }];
  const err = [{ archivo: "a.html", hallazgos: [{ regla: "x", severidad: "error", mensaje: "m" }] }];
  assert.equal(debeFallar(limpio, "error"), false);
  assert.equal(debeFallar(limpio, "warning"), false);
  assert.equal(debeFallar(aviso, "error"), false);
  assert.equal(debeFallar(aviso, "warning"), true);
  assert.equal(debeFallar(err, "error"), true);
  assert.equal(debeFallar(err, "warning"), true);
  assert.equal(debeFallar(err, "never"), false);
  assert.throws(() => debeFallar(err, "otro"), /fail-on/);
});

test("comentario: marcador oculto, español y tabla", () => {
  const md = formatoComentario(res);
  assert.ok(md.startsWith(MARCADOR));
  assert.match(md, /## Auditoría SEO y accesibilidad/);
  assert.match(md, /### `con-fallos.html`/);
  assert.match(md, /\| Gravedad \| Regla \| Problema \|/);
  assert.match(md, /\| Error \| `img-sin-alt` \|/);
  assert.match(md, /\| Aviso \| `noindex` \|/);
  assert.ok(!md.includes("### `bueno.html`"));
});

test("comentario: todo en orden y carpeta vacía", () => {
  assert.match(formatoComentario(solo("bueno.html")), /Todo en orden: 1 página/);
  assert.match(formatoComentario([]), /No se encontró ningún archivo HTML/);
});

test("comentario: escapa barras verticales", () => {
  const md = formatoComentario([{ archivo: "a.html", hallazgos: [{ regla: "r", severidad: "error", mensaje: "a|b" }] }]);
  assert.ok(md.includes("a\\|b"));
});

test("comentario: una barra invertida antes de la vertical no rompe la tabla", () => {
  const md = formatoComentario([{ archivo: "a.html", hallazgos: [{ regla: "r", severidad: "error", mensaje: "a\\|b" }] }]);
  assert.ok(md.includes("a\\\\\\|b"));
});
