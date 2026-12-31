# seo-es-action

[Léelo en español](README.es.md)

A zero-dependency GitHub Action (Node 24) that audits the generated HTML of a website (for example `dist/`) and posts **a comment in Spanish** on the pull request with basic SEO and accessibility problems. If the comment already exists (hidden HTML marker), it is updated instead of duplicated.

## See it

![Terminal: a page with mistakes gives 3 errors and 5 warnings in Spanish, and the check fails, exit 1](docs/demo.gif)

## Usage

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

The same workflow, with comments in Spanish, is in [`examples/workflow.yml`](examples/workflow.yml).

## Inputs

| Input | Default | Meaning |
| --- | --- | --- |
| `path` | `dist` | Folder with the generated `.html` files (searched recursively). |
| `fail-on` | `error` | `error`: fail on errors. `warning`: fail on errors or warnings. `never`: does not fail on what it finds, but it does if `path` does not exist. With no HTML files it fails, except with `never`. |
| `comment` | `true` | `false` skips the PR comment. |
| `production` | `true` | Set `false` on preview builds to silence the `noindex` warning. |
| `github-token` | `${{ github.token }}` | Token for the REST API. Needs `pull-requests: write`. |

## Rules (`src/reglas.js`)

| Id | Severity | Checks |
| --- | --- | --- |
| `title-ausente` | error | `<title>` missing or empty |
| `title-largo` | warning | title longer than 60 characters |
| `description-ausente` | warning | no `<meta name="description">` or empty |
| `lang-ausente` | error | no `lang` on `<html>` |
| `h1-ausente` | error | no `<h1>` |
| `h1-multiple` | warning | more than one `<h1>` |
| `img-sin-alt` | error | `<img>` without `alt` (`alt=""` is accepted as decorative) |
| `enlace-sin-texto` | error | `<a href>` with no text, `aria-label`, `aria-labelledby`, `title` or image with alt |
| `canonical-ausente` | warning | no `<link rel="canonical">` |
| `noindex` | warning | `meta robots` with `noindex`/`none` (only when `production` is true) |

Try it locally with the files in [`ejemplos/`](ejemplos/): `bueno.html` passes, `con-fallos.html` triggers most rules.

```sh
INPUT_PATH=ejemplos INPUT_COMMENT=false node src/index.js
```

## Limits

The parser is a small one-pass tokenizer, not a real HTML parser.

- It does **not run JavaScript**: content rendered on the client is invisible to it. It audits the HTML as emitted by the build.
- It does not validate HTML, does not resolve `<base>`, does not follow links and does not check color contrast or heading order.
- Comments, `<script>`, `<style>` and `<template>` are stripped before analysis. Unusual markup (unclosed tags, `>` inside unquoted attributes) can give wrong results.
- `aria-labelledby` is only checked for being non-empty, not that the target exists.
- Thresholds (60 characters) are conventions, not Google requirements.
- If the comment cannot be posted (for example a fork PR with a read-only token), the job only warns; the exit code depends on `fail-on` alone.
- Only the first 20 pages (2000 comments) of PR comments are searched for the marker.
- It is a first filter, not a replacement for a full audit.

## Tests

```sh
node --test
```

The GitHub API is never called in tests: `fetch` is injected and mocked.

## Sources

Checked on 2026-12-09:

- Action metadata, `runs.using: node24` and `runs.main`: https://docs.github.com/en/actions/reference/workflows-and-actions/metadata-syntax
- Issue comments endpoints (list `GET /repos/{owner}/{repo}/issues/{issue_number}/comments`, create `POST` on the same path, update `PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}`): https://docs.github.com/en/rest/issues/comments
- `GITHUB_TOKEN` and `permissions`: https://docs.github.com/en/actions/security-for-github-actions/security-guides/automatic-token-authentication
- `pull-requests: write` in the permissions list: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax

Rules were inspired by [`seo-gate`](../../bin/seo-gate.js), in this same repository; the action shares no code with it.

## License

MIT, Mateo Pinto.
