# seo-es-action

[Read it in English](README.md)

GitHub Action sin dependencias (Node 24) que audita los HTML generados de tu web (por ejemplo `dist/`) y deja **un comentario en español** en la pull request con problemas básicos de SEO y accesibilidad. Si el comentario ya existe (marcador HTML oculto), lo actualiza en vez de duplicarlo.

## Míralo

![Terminal: una página con fallos da 3 errores y 5 avisos, y la comprobación falla, sale 1](docs/demo.gif)

## Uso

```yaml
name: SEO y accesibilidad
on:
  pull_request:
permissions:
  contents: read
  pull-requests: write
jobs:
  seo:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
      - run: npm ci && npm run build
      - uses: mateopinto56-go/web-release-gates/tools/seo-es-action@main
        with:
          path: dist
          fail-on: error
          comment: "true"
```

El mismo archivo está en [`examples/workflow.yml`](examples/workflow.yml).

## Entradas

| Entrada | Por defecto | Significado |
| --- | --- | --- |
| `path` | `dist` | Carpeta con los `.html` generados (búsqueda recursiva). |
| `fail-on` | `error` | `error`: falla con errores. `warning`: falla con errores o avisos. `never`: no falla por lo que encuentra, pero sí si `path` no existe. Sin archivos HTML falla, salvo con `never`. |
| `comment` | `true` | `false` no publica el comentario. |
| `production` | `true` | Ponlo en `false` en previews para silenciar el aviso `noindex`. |
| `github-token` | `${{ github.token }}` | Token para la API REST. Necesita `pull-requests: write`. |

## Reglas (`src/reglas.js`)

| Id | Gravedad | Qué comprueba |
| --- | --- | --- |
| `title-ausente` | error | falta `<title>` o está vacío |
| `title-largo` | aviso | title de más de 60 caracteres |
| `description-ausente` | aviso | falta `<meta name="description">` o está vacía |
| `lang-ausente` | error | falta `lang` en `<html>` |
| `h1-ausente` | error | ningún `<h1>` |
| `h1-multiple` | aviso | más de un `<h1>` |
| `img-sin-alt` | error | `<img>` sin `alt` (`alt=""` se acepta como decorativa) |
| `enlace-sin-texto` | error | `<a href>` sin texto, `aria-label`, `aria-labelledby`, `title` ni imagen con alt |
| `canonical-ausente` | aviso | falta `<link rel="canonical">` |
| `noindex` | aviso | `meta robots` con `noindex`/`none` (solo si `production` es true) |

Pruébalo con los archivos de [`ejemplos/`](ejemplos/): `bueno.html` pasa y `con-fallos.html` activa casi todas las reglas.

```sh
INPUT_PATH=ejemplos INPUT_COMMENT=false node src/index.js
```

## Límites

El analizador es un tokenizador pequeño de una sola pasada, no un parser HTML real.

- **No ejecuta JavaScript**: el contenido que se pinta en el cliente no lo ve. Audita el HTML tal como lo deja el build.
- No valida HTML, no resuelve `<base>`, no sigue enlaces y no revisa contraste ni orden de encabezados.
- Quita comentarios, `<script>`, `<style>` y `<template>` antes de analizar. Un marcado raro (etiquetas sin cerrar, `>` dentro de atributos sin comillas) puede dar resultados erróneos.
- De `aria-labelledby` solo comprueba que no esté vacío, no que el destino exista.
- El umbral de 60 caracteres es una convención, no un requisito de Google.
- Si no se puede publicar el comentario (por ejemplo una PR desde un fork con token de solo lectura), el job solo avisa; el código de salida depende únicamente de `fail-on`.
- Solo se buscan el marcador en las primeras 20 páginas de comentarios (2000).
- Es un primer filtro, no sustituye a una auditoría completa.

## Tests

```sh
node --test
```

Los tests nunca llaman a la API de GitHub: `fetch` se inyecta y se simula.

## Fuentes

Consultadas el 2026-12-09:

- Metadatos de action.yml, `runs.using: node24` y `runs.main`: https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax
- Endpoints de comentarios de issues (listar `GET /repos/{owner}/{repo}/issues/{issue_number}/comments`, crear `POST` en la misma ruta, actualizar `PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}`): https://docs.github.com/en/rest/issues/comments
- `GITHUB_TOKEN` y `permissions`: https://docs.github.com/en/actions/security-for-github-actions/security-guides/automatic-token-authentication
- `pull-requests: write` en la lista de permisos: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax

Las reglas se inspiran en [`seo-gate`](../../bin/seo-gate.js), de este mismo repositorio; la acción no comparte código con él.

## Licencia

MIT, Mateo Pinto.
