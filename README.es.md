![La página de una panadería que parece terminada y, debajo, lo que seo-gate dice de ella, en inglés: el título tiene 4 caracteres, falta la meta descripción, una imagen no tiene alt y el JSON-LD no es JSON válido](docs/seo-gate.es.webp)

[English](README.md) | Español

# web-release-gates: un linter de SEO para páginas web

**Revisa las metaetiquetas de SEO de una página web (título, descripción y canónica) antes de publicarla, también en localhost.** Encuentra lo que no se ve al mirar la página: una descripción que falta, una imagen sin texto alternativo, datos estructurados (JSON-LD) rotos.

Pega esto en una terminal, en cualquier carpeta:

```sh
npx -y --allow-git=root github:mateopinto56-go/web-release-gates https://mateopinto56-go.github.io/web-release-gates/bakery/
```

Comprueba [la página de la imagen](https://mateopinto56-go.github.io/web-release-gates/bakery/) y encuentra los mismos cuatro problemas.

Ahora pon la dirección de tu página. También vale `http://localhost:3000`. Si el sitio ya está publicado, añade `--site` y comprueba todas las páginas de su sitemap. Así encuentra también títulos y descripciones repetidos, y páginas del sitemap que no abren:

```sh
npx -y --allow-git=root github:mateopinto56-go/web-release-gates https://mateopinto56-go.github.io/web-release-gates/ --site
```

Para comprobar un sitio entero antes de publicarlo, dale la carpeta de su HTML ya construido:

```sh
npx -y --allow-git=root github:mateopinto56-go/web-release-gates dist
```

Solo lee, y sale con 1 si alguna página tiene un problema. No ejecuta scripts. En una carpeta se salta las páginas marcadas `noindex` y, si se las salta todas, avisa y sale igualmente con 0. Necesita git y Node 20.19+, 22.12+ o 24+, y la primera vez npm tarda cerca de medio minuto en descargarlo. npm 12 necesita `--allow-git=root` para esto.

O [pega una página en el navegador](https://mateopinto56-go.github.io/web-release-gates/try/) (en inglés), sin instalar nada. La página de la imagen está en `examples/before`, y la corregida, en `examples/after`. La foto del pan es [de Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Bread_at_L%27Appartement_4F.jpg), CC0.

## ¿Tu enlace sale sin imagen en WhatsApp?

`link-preview` compara una página con [la lista que publica Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/): las cuatro etiquetas `og:` dentro de `<head>` y en los primeros 300 KB, y una imagen con la dirección entera, de menos de 600 KB, de 300 píxeles de ancho o más y como mucho 4 veces más ancha que alta.

```sh
npx -y --allow-git=root --package=github:mateopinto56-go/web-release-gates link-preview https://mateopinto56-go.github.io/web-release-gates/bakery/
```

Añade `--site` para saber qué páginas de un sitio publicado tienen un problema. O [pega tu página en el navegador](https://mateopinto56-go.github.io/web-release-gates/link-preview/es/). También lee una carpeta antes de publicarla y mide las imágenes que hay en ella. Deja fuera la página 404 y las que solo te mandan a otra dirección.

Pasa mucho. El 31 de diciembre de 2026 le dimos las páginas que la gente estaba compartiendo en Hacker News, una por sitio. Pudo leer 307, y 110 tenían un problema con la imagen: 77 no tenían `og:image`, y 33 tenían una que no carga o que la lista no admite, por ejemplo porque pesa demasiado. Para volver a contarlas, corre `npm ci && node scripts/shared-links.js` en una copia de este repositorio.

Ese mismo día le dimos la portada de 1.000 webs colombianas. Pudo leer 703, y 496 tenían un problema con la imagen: 381 no tenían `og:image`, y 115 tenían una que no carga o que la lista no admite. En las del Gobierno falla el 85 %: [aquí está el estudio](https://mateopinto56-go.github.io/web-release-gates/estudio-colombia/). Otras 38 no cuentan, porque te mandan a otra dirección, piden comprobar que eres una persona o están casi vacías; las demás no se dejaron leer. Son las 1.000 primeras de la lista WNVV9 de [Tranco](https://tranco-list.eu/) que terminan en `.com.co`, `.gov.co`, `.edu.co`, `.org.co`, `.net.co` o `.mil.co`. Para volver a contarlas, guarda los dominios en un archivo, uno por línea, y corre `npm ci && node scripts/shared-links.js dominios.txt`.

## ¿Tu página no aparece en Google?

A veces es la propia página la que pide no salir, con `noindex`: es un ajuste que se pone mientras se construye la web y que se olvida quitar. `seo-gate` avisa si lo encuentra en la página de una dirección. También lo dice, sin instalar nada, [la página para revisarlo en el navegador](https://mateopinto56-go.github.io/web-release-gates/no-aparece-en-google/).

El 31 de diciembre de 2026 revisamos así las mismas 1.000 portadas colombianas. Pudimos leer 705, dos más que para la foto: es una cuenta de una hora antes, y no todas las webs contestan siempre. De ellas, 173 no tenían descripción, 10 no tenían título y 5 pedían no salir en los buscadores.

## ¿Te toca llenar el ITA?

La Procuraduría les hace cada año a las entidades públicas de Colombia nueve preguntas sobre la accesibilidad de su página. [Aquí pegas el código de la tuya](https://mateopinto56-go.github.io/web-release-gates/accesibilidad-ita/) y ves, pregunta por pregunta, qué hay que corregir y qué hay que mirar a mano. No dice que cumples: eso ningún programa lo puede saber.

Usa axe-core, como `a11y-gate`, y añade seis comprobaciones: el idioma que declara la página, los videos, los documentos, el buscador, si se recarga sola y si algo puede sonar solo.

El 31 de diciembre de 2026 revisamos así las portadas `.gov.co` que hay entre esas mismas 1.000, que son 232. Pudimos leer 162, y 142 tenían algo que corregir en el código: 77 con enlaces sin texto, 65 con títulos que se saltan un nivel y 39 que no dejan ampliar en el celular. Las otras 70 no cuentan: 60 no se dejaron leer, 7 te mandan a otra dirección, piden comprobar que eres una persona o están casi vacías, y con 3 el programa no pudo. Como no se leen los archivos de estilos, alguno de esos errores puede estar en algo que no se ve.

## Encontró fallos en nuestras propias páginas

El 30 de diciembre de 2026 le dimos a `seo-gate` nuestras 19 páginas, y 17 no pasaron. Esta es una de ellas, [la de media-qa](https://mateopinto56-go.github.io/media-qa/), antes y después:

![La página de media-qa dos veces. Antes, seo-gate avisa de un título de 8 caracteres, sin meta descripción y sin canonical. Después, dice OK.](docs/own-page.es.webp)

Nadie lo había notado, porque estos fallos no se ven mirando la página. Ahora el guion que construye la página también corre `seo-gate`, y [se para si falla](https://github.com/mateopinto56-go/media-qa/blob/main/scripts/build-pages.sh). El diseño también es nuevo, pero eso no lo pidió `seo-gate`: no lo mira.

## Las herramientas

| Herramienta | Qué comprueba |
| --- | --- |
| `seo-gate` | Por página: título y meta descripción (presencia, rango de longitud, sin cortar con puntos suspensivos), un solo `rel=canonical` (https absoluto), exactamente un `<h1>`, `lang`, imágenes con `alt`, JSON-LD con JSON válido; en todo el sitio: títulos y descripciones duplicados y, con `--site`, páginas del sitemap que no abren. |
| `link-preview` | Por qué un enlace compartido sale sin título o sin imagen en WhatsApp: `og:title`, `og:description`, `og:url` y `og:image`, y el peso y el tamaño de la imagen. |
| `llms-txt` | `generate` crea un `llms.txt` con el título y la descripción de cada página que tiene título y se puede indexar, o `check` valida un archivo existente contra el formato. |
| `ai-readiness` | `robots.txt` (acceso de rastreadores con nombre, línea `Sitemap`), `sitemap.xml`, formato de `llms.txt` y JSON-LD bien formado (propiedades requeridas por tipo). |
| `a11y-gate` | [axe-core](https://github.com/dequelabs/axe-core) en cada página, salvo el contraste de color, que necesita un navegador real. Su `--self-test` demuestra que la compuerta falla ante una página con defectos sembrados. |
| `contrast` | Razón de contraste WCAG de dos colores que escribes tú, AA o AAA, texto normal o grande. No lee tus páginas. |

## Lo instalamos por ti

¿Prefieres no montarlo tú? Lo hacemos por ti:

- ponemos las puertas de SEO, preparación para IA y accesibilidad en el CI de tu web para que, una vez activado el bloqueo, una compilación que no las pase no se publique;
- ajustamos los umbrales y las comprobaciones a tu sitio, y empezamos con las puertas solo avisando antes de que bloqueen nada;
- lo dejamos probado, documentado y entregado a tu equipo.

Cuéntanos qué usas hoy y te respondemos con alcance y plazo antes de empezar: [Lo instalamos por ti](https://github.com/mateopinto56-go/agent-ops-toolkit/blob/main/docs/lo-instalamos.md?utm_source=github&utm_medium=readme&utm_campaign=web-release-gates).

## Instalación

```sh
git clone https://github.com/mateopinto56-go/web-release-gates.git && cd web-release-gates && npm ci
node bin/seo-gate.js /ruta/a/tu-sitio/dist
```

Tres dependencias: `parse5`, para las cinco herramientas que leen tus páginas, y `axe-core` y `jsdom`, solo para `a11y-gate`.

Cada versión se publica también en GitHub Packages. El registro pide iniciar sesión incluso para paquetes públicos: usa tu usuario de GitHub y, como contraseña, un token personal (classic) con `read:packages` ([documentación de GitHub](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry)).

```sh
npm login --scope=@mateopinto56-go --auth-type=legacy --registry=https://npm.pkg.github.com
npm install --save-dev --@mateopinto56-go:registry=https://npm.pkg.github.com @mateopinto56-go/web-release-gates
./node_modules/.bin/seo-gate dist
```

Las otras herramientas están en la misma carpeta: `link-preview`, `llms-txt`, `ai-readiness`, `a11y-gate` y `contrast`.

No uses `npx seo-gate`: si este paquete no está instalado en la carpeta actual, `npx` puede descargar de npmjs.com el paquete `seo-gate`, que es de otro autor y no tiene relación con este. Lo mismo pasa con `ai-readiness`, `a11y-gate` y `contrast`, que allí también son de otros autores.

## Ejemplos

La página con problemas y, después, la corregida:

![Terminal, en inglés: seo-gate encuentra los cuatro problemas de examples/before y dice OK en examples/after](docs/demo.gif)

`dist` no forma parte de este repositorio: es la salida de compilación de tu propio sitio. Cambia `dist` por la carpeta que contiene tu HTML compilado (si no existe, `seo-gate` lo dice y sale con `2`).

```sh
node bin/seo-gate.js dist --config examples/gate.example.json
node bin/llms-txt.js generate dist --site-url https://example.com --name "Example" --summary "What the site is." --out dist/llms.txt
node bin/llms-txt.js check dist/llms.txt
node bin/ai-readiness.js dist --require-llms
node bin/a11y-gate.js --self-test && node bin/a11y-gate.js dist --min-impact serious
node bin/contrast.js "#767676" "#ffffff" --level AA
```

## Opciones

```text
seo-gate DIR|URL [--site [--max N]] [--config gate.json] [--json]
link-preview DIR|URL [--site [--max N]] [--json]
llms-txt generate DIR --site-url URL --name NAME [--summary TEXT] [--optional /prefix]... [--out FILE]
llms-txt check FILE [--json]
ai-readiness DIR [--require-llms] [--crawlers A,B] [--json]
a11y-gate DIR [--min-impact serious|critical|moderate|minor] [--json]
a11y-gate --self-test
contrast FG BG [--level AA|AAA] [--large]
```

- `--json` imprime el resultado en JSON. Una opción también se puede escribir como `--opción=VALOR`.
- Con una dirección, `seo-gate` comprueba esa sola página tal como la manda el servidor, también si está marcada `noindex`. En ese caso avisa además de que los buscadores no la van a mostrar: mira `<meta name="robots">`, `<meta name="googlebot">` y la cabecera `X-Robots-Tag`. Sigue las redirecciones del servidor, pero no los enlaces de la página. Algunos sitios responden 403 a los programas: abre la página, copia su HTML y [pégalo en la versión del navegador](https://mateopinto56-go.github.io/web-release-gates/try/) (en inglés).
- Con `--site`, `seo-gate` y `link-preview` leen el sitemap que nombra `robots.txt`, o `sitemap.xml`, y hasta 200 de sus páginas, de cuatro en cuatro; `--max` pone otro número. En una dirección que no es la raíz y tiene su propio `sitemap.xml`, como puede tenerlo `https://example.com/docs/`, leen solo ese. Un aviso dice cuántas direcciones de otros sitios dejaron fuera. Una página que el sitemap nombra y no abre es un problema. Las dos dejan fuera los archivos que no son HTML y las páginas que te mandan a otro sitio; `seo-gate` se salta además las marcadas `noindex`, y dice cuántas se saltó. Si el sitemap solo tiene direcciones de otro sitio, como en una copia de pruebas, leen las mismas rutas en la dirección que les diste.
- `seo-gate --config` cambia solo los valores que nombra tu archivo; los demás siguen con los de fábrica. `min` y `max` deben ser números. Un nombre que no conoce se ignora con un aviso y el código de salida no cambia: revisa cómo está escrito.
- En una carpeta, `seo-gate` se salta tres clases de página y dice cuántas son: las marcadas `noindex`, la de error (un archivo llamado `404.html`, o `/404/index.html`) y las que solo redirigen (`<meta http-equiv="refresh">` con 0 segundos y una dirección). Pon `"skipNoindex": false` en la configuración para comprobarlas todas. `llms-txt generate` las deja fuera siempre.
- `llms-txt --optional` pone en la sección `Optional` las páginas cuya ruta empieza por ese prefijo. Se puede repetir. Sin `--out`, el texto sale por la consola. `--out` reemplaza el archivo si ya existe, salvo que sea una página que lee en `DIR` o un enlace a una: entonces no escribe nada y sale con `2`.
- `a11y-gate` cuenta los problemas de impacto `serious` o mayor, salvo que indiques `--min-impact`.
- `contrast` usa el nivel `AA` y texto normal, salvo que indiques `--level` o `--large`.

Códigos de salida: `0` pasa, `1` hay problemas, `2` error de uso, o un archivo, una carpeta o una dirección que no se puede leer, o un archivo que no se puede escribir. Una opción que no existe o un argumento de más sale con `2`; un nombre desconocido dentro de `--config` solo avisa. Úsalos como pasos de CI.

- `ai-readiness` falla (`1`) cuando el grupo `User-agent: *` de `robots.txt` lleva `Disallow: /`, aunque otras reglas dejen entrar a algún rastreador o a alguna página, `sitemap.xml` o `sitemap-index.xml` no empieza y acaba como un sitemap (o como un canal RSS o Atom), `llms.txt` no es válido o un bloque JSON-LD está mal.
- Un `Product` sin `review`, `aggregateRating` ni `offers` es un bloque mal; si tiene `@id`, `isVariantOf` o `inProductGroupWithID`, pueden estar en otro sitio y solo es un aviso.
- De una variante con página propia aquí basta su `url`. En un `Product` dentro de otro elemento (que no esté directamente en `@graph`) no se comprueba si lleva `review`, `aggregateRating` u `offers`.
- `ai-readiness` también solo avisa, y sale con `0`, cuando falta `robots.txt`, su línea `Sitemap`, el sitemap o `llms.txt`; con `--require-llms`, que falte `llms.txt` es un fallo.
- El acceso de cada rastreador con nombre solo se informa. Una carpeta sin páginas HTML sale con `2`.

## Reglas y fuentes

Estas son las fuentes. Los límites de longitud, el `<h1>` único y el aviso de puntos suspensivos son reglas nuestras; se pueden cambiar todas menos la última.

- **Formato llms.txt:** <https://llmstxt.org>, versión 2.1 (H1 con el nombre, lo único obligatorio; resumen opcional en cita; línea opcional `Base URL:`; texto opcional; secciones H2 opcionales con una lista de `- [nombre](dirección): notas`, donde la dirección puede ser relativa). No se abre ninguna dirección. La versión 2 le quitó a la sección `Optional` su significado especial, pero se puede seguir usando.
- **Datos estructurados:** <https://schema.org> (vocabulario) y Google Search Central, [Introducción a los datos estructurados](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data) y las páginas por función (por ejemplo [Breadcrumb](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb) y [Product](https://developers.google.com/search/docs/appearance/structured-data/product-snippet)) para las propiedades requeridas de `lib/ai.js`. Google dejó de mostrar el resultado de preguntas frecuentes en [mayo de 2026](https://developers.google.com/search/updates); `FAQPage` se sigue comprobando, porque sin preguntas no dice nada.
- **Títulos y descripciones:** Google Search Central, [Title links](https://developers.google.com/search/docs/appearance/title-link) y [Snippets](https://developers.google.com/search/docs/appearance/snippet). Google documenta que **no hay un límite fijo de longitud**; los rangos por defecto (título 15-65, descripción 50-170) son convenciones propias, no reglas de Google. Un carácter chino, japonés o coreano cuenta como dos, porque ocupa el ancho de dos latinos y los resultados de búsqueda cortan por el ancho. Lo que recomienda la documentación es texto único y descriptivo por página.
- **Variantes aceptadas:** una Review anidada con `review` no necesita `itemReviewed` ([fragmentos de reseñas](https://developers.google.com/search/docs/appearance/structured-data/review-snippet)); una Question de página de preguntas y respuestas puede tener solo `suggestedAnswer` ([Q&A](https://developers.google.com/search/docs/appearance/structured-data/qapage)); un `ListItem` de carrusel de resumen solo necesita `position` y `url` ([carrusel](https://developers.google.com/search/docs/appearance/structured-data/carousel)); un `JobPosting` totalmente remoto con `applicantLocationRequirements` no necesita `jobLocation` ([ofertas de empleo](https://developers.google.com/search/docs/appearance/structured-data/job-posting)); una variante de `Product` con página propia puede llevar solo su `url` ([variantes](https://developers.google.com/search/docs/appearance/structured-data/product-variants)); la Review de un `Product` con dos o más `positiveNotes` o `negativeNotes` no necesita `reviewRating` ([fragmento de producto](https://developers.google.com/search/docs/appearance/structured-data/product-snippet)); la Question de una ficha de estudio lleva `text`, no `name` ([preguntas educativas](https://developers.google.com/search/docs/appearance/structured-data/education-qa)); un `Event` o `LocalBusiness` de un carrusel, con `url` e `image`, no necesita fecha, lugar ni dirección ([carrusel, beta](https://developers.google.com/search/docs/appearance/structured-data/carousels-beta)). Un artículo en una `ItemList` puede llevar su `headline` como nombre.
- **URL canónicas:** Google Search Central, [Consolidate duplicate URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls).
- **Páginas que se dejan fuera:** Google Search Central. [No indexa las direcciones que responden 404](https://developers.google.com/search/docs/crawling-indexing/http-network-errors) y lee un `meta refresh` de 0 segundos como [una redirección permanente](https://developers.google.com/search/docs/crawling-indexing/301-redirects#metarefresh).
- **robots.txt:** [RFC 9309](https://www.rfc-editor.org/rfc/rfc9309) y la [introducción a robots.txt](https://developers.google.com/search/docs/crawling-indexing/robots/intro) de Google. Los tokens de rastreador de `lib/ai.js` (`GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `Claude-User`, `Claude-SearchBot`, `PerplexityBot`, `Google-Extended`, `CCBot`) son los nombres de user-agent publicados por sus operadores; son identificadores que el verificador necesita y nada más. Consulta la documentación de cada operador para la lista vigente y sustitúyela con `--crawlers`.
- **Accesibilidad:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/) (fórmula y umbrales de contraste) y las reglas propias de axe-core.

## Límites

- Estas compuertas comprueban el formato y unas reglas fijas. No predicen posicionamiento, citas ni experiencia de usuario, y solo `link-preview` lee Open Graph: las cuatro etiquetas que usa WhatsApp.
- El HTML se lee con `parse5`, que sigue el estándar de HTML, y los scripts no se ejecutan: el texto dentro de un `<script>` o de un comentario no es parte de la página, y tampoco lo que añadiría un script.
- `seo-gate` comprueba las imágenes y los títulos dentro de un `<select>`, porque Chrome actual los muestra; `a11y-gate` no los ve.
- `a11y-gate` corre en jsdom, que no tiene motor de maquetación: allí el contraste de color está desactivado y otras reglas que necesitan renderizado pueden no avisar de nada (usa `contrast` para pares de colores conocidos y un navegador real para el resto), y no sustituye la revisión manual con teclado y lector de pantalla.

## También en este repositorio

- [`seo-es-action`](tools/seo-es-action/README.es.md): acción de GitHub que comenta en la propuesta, en español, los problemas básicos de SEO y accesibilidad de las páginas generadas.

## Pruebas

```sh
bash tests/run.sh
```

## Licencia

MIT, ver [LICENSE](LICENSE).
