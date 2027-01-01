#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
test -f README.md -a ! -L README.md
source_url=$(git remote get-url origin)
source_url=${source_url%.git}
[[ "$source_url" =~ ^https://github\.com/mateopinto56-go/[A-Za-z0-9._-]+$ ]] || { echo 'The origin must be https://github.com/mateopinto56-go/<repo>'; exit 1; }
[[ -z "${GITHUB_REPOSITORY:-}" || "$GITHUB_REPOSITORY" == "${source_url#https://github.com/}" ]] || { echo 'The origin is not the repository of this workflow'; exit 1; }
export PAGES_SOURCE_URL="$source_url"
test ! -e _site || { echo '_site already exists; remove it before building'; exit 1; }
mkdir _site
# The picture for when somebody shares a page. It is a copy of ours: the address that GitHub gives to its own changes with the picture, and the old one stops working.
cp docs/social.png _site/social.png
pandoc README.md --from=gfm-raw_html --to=html5 --standalone \
  --lua-filter=scripts/pages-links.lua --template=scripts/pages.html --metadata pagetitle="$(sed -n '/^# /{s///p;q;}' README.md)" \
  --metadata canonical="https://mateopinto56-go.github.io/${source_url##*/}/" --metadata description="Check the SEO meta tags of a web page (title, description and canonical), also on localhost, and find missing alt text and broken JSON-LD." \
  --metadata image="https://mateopinto56-go.github.io/${source_url##*/}/social.png" \
  --output=_site/index.html
# Long commands scroll sideways: with the keyboard too.
perl -pi -e 's/<pre(?=[\s>])/<pre tabindex="0"/g' _site/index.html
# No active tags in the output.
if grep -Eiq '<(script|iframe|object|embed)|<[a-z][^>]* on[a-z]+=' _site/index.html; then echo 'Active HTML in the output'; exit 1; fi
grep -q '<main>' _site/index.html
bash scripts/build-try.sh
# Every page that is there now: the example with mistakes comes later.
{ echo '<?xml version="1.0" encoding="UTF-8"?>'; echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
  find _site -name index.html | sort | sed "s|^_site/\(.*\)index.html$|<url><loc>https://mateopinto56-go.github.io/${source_url##*/}/\1</loc></url>|"; echo '</urlset>'; } > _site/sitemap.xml
node bin/seo-gate.js _site # our own pages pass our own check
node bin/link-preview.js _site
cp -R examples/before _site/bakery # the page that the README tells people to check, with its mistakes
