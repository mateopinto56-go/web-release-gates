#!/usr/bin/env bash
# Adds the pages where people try the tools in the browser: _site/try, _site/link-preview, which is also in Spanish, _site/no-aparece-en-google, _site/accesibilidad-ita and _site/estudio-colombia. scripts/build-pages.sh runs it.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir _site/try
cp try/* _site/try/
# the picture of the main page, for when somebody shares this link
cp -R link-preview no-aparece-en-google accesibilidad-ita estudio-colombia _site/
for page in try link-preview link-preview/es no-aparece-en-google accesibilidad-ita; do
  { grep -E '"(og:image|twitter:card)"' _site/index.html || true; } | sed '/rel="canonical"/r /dev/stdin' "$page/index.html" > "_site/$page/index.html"
done
# the tool's own rules and HTML reader, with parse5 and entities as npm installed them
mkdir -p _site/try/lib _site/try/parse5 _site/try/entities
cp lib/rules.js lib/share.js _site/try/lib/
sed -e '/from "node:/d' -e 's#from "parse5"#from "../parse5/index.js"#' lib/html.js > _site/try/lib/html.js
(cd node_modules/parse5/dist && find . -name '*.js' ! -path './cjs/*' | tar -cf - -T - | tar -xf - -C "$OLDPWD/_site/try/parse5")
(cd node_modules/entities/dist && find . -name '*.js' | tar -cf - -T - | tar -xf - -C "$OLDPWD/_site/try/entities")
cp node_modules/parse5/LICENSE _site/try/parse5/LICENSE.txt
cp node_modules/entities/LICENSE _site/try/entities/LICENSE.txt
find _site/try/parse5 -name '*.js' | while IFS= read -r f; do
  up=$(dirname "${f#_site/try/}" | sed 's#[^/][^/]*#..#g')
  sed "s#from 'entities/\\([a-z]*\\)'#from '$up/entities/\\1.js'#" "$f" > "$f.new" && mv "$f.new" "$f"
done
# axe-core, for the page about the ITA
mkdir _site/accesibilidad-ita/axe
cp node_modules/axe-core/axe.min.js node_modules/axe-core/LICENSE _site/accesibilidad-ita/axe/
# no import may be left that a browser cannot resolve
if grep -rnE "^[^/]*(from|import) ?['\"][^.'\"]" --include='*.js' _site/try _site/link-preview _site/no-aparece-en-google _site/accesibilidad-ita; then echo 'An import that the browser cannot load'; exit 1; fi
