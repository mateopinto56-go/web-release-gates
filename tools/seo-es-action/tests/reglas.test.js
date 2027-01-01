import { test } from "node:test";
import assert from "node:assert/strict";
import { auditarHtml } from "../src/reglas.js";

const BASE = `<!doctype html><html lang="es"><head><title>Hola</title>
<meta name="description" content="Descripción"><link rel="canonical" href="https://x.es/"></head>
<body><h1>Título</h1></body></html>`;

const ids = (html, o) => auditarHtml(html, o).map((h) => h.regla);
const quitar = (re) => BASE.replace(re, "");

test("página base correcta: sin hallazgos", () => assert.deepEqual(ids(BASE), []));

test("title-ausente: positivo (falta y vacío)", () => {
  assert.ok(ids(quitar(/<title>.*<\/title>/)).includes("title-ausente"));
  assert.ok(ids(BASE.replace("Hola", "  ")).includes("title-ausente"));
});
test("title-ausente: negativo", () => assert.ok(!ids(BASE).includes("title-ausente")));

test("title-largo: positivo (61) y negativo (60)", () => {
  assert.ok(ids(BASE.replace("Hola", "a".repeat(61))).includes("title-largo"));
  assert.ok(!ids(BASE.replace("Hola", "a".repeat(60))).includes("title-largo"));
});

test("description-ausente: positivo y negativo", () => {
  assert.ok(ids(quitar(/<meta name="description"[^>]*>/)).includes("description-ausente"));
  assert.ok(ids(BASE.replace('content="Descripción"', 'content=""')).includes("description-ausente"));
  assert.ok(!ids(BASE).includes("description-ausente"));
});

test("lang-ausente: positivo y negativo", () => {
  assert.ok(ids(BASE.replace(' lang="es"', "")).includes("lang-ausente"));
  assert.ok(!ids(BASE).includes("lang-ausente"));
});

test("h1: ninguno, varios y uno", () => {
  assert.ok(ids(BASE.replace("<h1>Título</h1>", "")).includes("h1-ausente"));
  const dos = ids(BASE.replace("<h1>Título</h1>", "<h1>A</h1><h1>B</h1>"));
  assert.ok(dos.includes("h1-multiple") && !dos.includes("h1-ausente"));
  const uno = ids(BASE);
  assert.ok(!uno.includes("h1-ausente") && !uno.includes("h1-multiple"));
});

test("img-sin-alt: positivo, alt vacío decorativo y con alt", () => {
  assert.ok(ids(BASE.replace("</body>", '<img src="a.png"></body>')).includes("img-sin-alt"));
  assert.ok(!ids(BASE.replace("</body>", '<img src="a.png" alt=""></body>')).includes("img-sin-alt"));
  assert.ok(!ids(BASE.replace("</body>", '<img src="a.png" alt="Foto">')).includes("img-sin-alt"));
});

test("enlace-sin-texto: positivo y negativos", () => {
  const con = (a) => ids(BASE.replace("</body>", `${a}</body>`));
  assert.ok(con('<a href="/x"></a>').includes("enlace-sin-texto"));
  assert.ok(con('<a href="/x"><span class="i"></span></a>').includes("enlace-sin-texto"));
  assert.ok(con('<a href="/x"><img src="a.png" alt=""></a>').includes("enlace-sin-texto"));
  assert.ok(!con('<a href="/x">Ver</a>').includes("enlace-sin-texto"));
  assert.ok(!con('<a href="/x" aria-label="Ver"></a>').includes("enlace-sin-texto"));
  assert.ok(!con('<a href="/x"><img src="a.png" alt="Ver"></a>').includes("enlace-sin-texto"));
  assert.ok(!con('<a name="ancla"></a>').includes("enlace-sin-texto"));
});

test("canonical-ausente: positivo y negativo", () => {
  assert.ok(ids(quitar(/<link rel="canonical"[^>]*>/)).includes("canonical-ausente"));
  assert.ok(!ids(BASE).includes("canonical-ausente"));
});

test("canonical-ausente: href vacío cuenta como ausente", () => {
  assert.ok(ids(BASE.replace('href="https://x.es/"', 'href=""')).includes("canonical-ausente"));
});

test("title-ausente: un <title> dentro de <svg> no cuenta como título de la página", () => {
  const sinTitle = quitar(/<title>.*<\/title>/).replace("<h1>", "<svg><title>icono</title></svg><h1>");
  assert.ok(ids(sinTitle).includes("title-ausente"));
  assert.ok(!ids(BASE.replace("<h1>", "<svg><title>icono</title></svg><h1>")).includes("title-ausente"));
});

test("noindex: positivo, negativo y desactivado fuera de producción", () => {
  const con = BASE.replace("</head>", '<meta name="robots" content="noindex, follow"></head>');
  const hallazgo = auditarHtml(con).find((h) => h.regla === "noindex");
  assert.equal(hallazgo.severidad, "warning");
  assert.ok(!ids(BASE.replace("</head>", '<meta name="robots" content="index,follow"></head>')).includes("noindex"));
  assert.ok(!ids(con, { produccion: false }).includes("noindex"));
});

test("ignora etiquetas dentro de comentarios y scripts", () => {
  const html = BASE.replace("</body>", '<!-- <img src="x"> --><script>var s="<h1>x</h1><img src=y>"</script></body>');
  assert.deepEqual(ids(html), []);
});

test("atributos con comillas simples y sin comillas", () => {
  const html = "<html lang=es><head><title>T</title><meta name=description content='d'><link rel=canonical href=/></head><body><h1>x</h1></body></html>";
  assert.deepEqual(ids(html), []);
});

test("noindex en el segundo meta robots, y «<!--» dentro de un script", () => {
  assert.ok(ids(BASE.replace("</head>", '<meta name="robots" content="max-snippet:20"><meta name="robots" content="noindex"></head>')).includes("noindex"));
  assert.ok(ids(BASE.replace("<h1>", '<script>var a = "<!--";</script><img src="a.png"><!-- fin --><h1>')).includes("img-sin-alt"));
});

test("un script termina en «</script foo=\"bar\">» y un comentario en «--!>», como en el navegador", () => {
  assert.ok(ids(BASE.replace("<h1>", '<script>var a = 1;</script foo="bar"><img src="a.png"><script></script><h1>')).includes("img-sin-alt"));
  assert.ok(ids(BASE.replace("<h1>", '<!-- a --!><img src="a.png"><!-- b --><h1>')).includes("img-sin-alt"));
});

test("lo que viene detrás de un <template> o de un comentario vacío también se mira", () => {
  for (const antes of ['<template><img src="t.png"></template>', "<template><template></template></template>", "<!---->", "<!-->", "<!--->"]) {
    assert.deepEqual(ids(BASE.replace("<h1>", `${antes}<h1>`)), [], antes);
    assert.deepEqual(ids(BASE.replace("<h1>", `${antes}<img src="a.png"><h1>`)), ["img-sin-alt"], antes);
  }
});

test("un enlace sin cerrar también se mira", () => {
  assert.ok(ids(BASE.replace("</body>", '<a href="/x"></body>')).includes("enlace-sin-texto"));
});

test("una página rara de 400 KB se lee en una sola pasada", () => {
  const antes = performance.now();
  for (const trozo of ["<!--", "<a ", "<a >", "<svg ", "<script>", '<meta "', "<", "</script "]) auditarHtml(trozo.repeat(400_000 / trozo.length));
  assert.ok(performance.now() - antes < 5000);
});

test("una etiqueta que se cierra sola dentro de un <svg> no se come el resto de la página", () => {
  for (const svg of ["<svg><title/><path d='M0 0'/></svg>", "<svg><style/></svg>", '<svg><script href="a.js"/></svg>', "<svg/>", "<svg><g><svg/><title>x</title></g></svg>"]) {
    assert.deepEqual(ids(BASE.replace("<h1>", `${svg}<h1>`)), []);
    assert.deepEqual(ids(BASE.replace("<title>", `${svg}<title>`)), []);
  }
  assert.ok(ids(BASE.replace("<h1>", '<svg width=1/><title/></svg><img src="a.png"><h1>')).includes("img-sin-alt"));
});
