![A bakery page that looks finished and, under it, what seo-gate says about it: the title has 4 characters, there is no meta description, an image has no alt and the JSON-LD is not valid JSON](docs/seo-gate.webp)

English | [Español](README.es.md)

# web-release-gates: an SEO linter for web pages

**Check the SEO meta tags of a web page (title, description and canonical) before you publish it, also on localhost.** It finds what you do not see by looking at the page: a missing description, missing alt text on an image, broken structured data (JSON-LD).

Paste this in a terminal, in any folder:

```sh
npx -y --allow-git=root github:mateopinto56-go/web-release-gates https://mateopinto56-go.github.io/web-release-gates/bakery/
```

It checks [the page of the picture](https://mateopinto56-go.github.io/web-release-gates/bakery/) and finds the same four problems.

Now put the address of your page. `http://localhost:3000` works too. If the site is already published, add `--site` and it checks all the pages in its sitemap. That also finds titles and descriptions that are repeated, and pages of the sitemap that do not open:

```sh
npx -y --allow-git=root github:mateopinto56-go/web-release-gates https://mateopinto56-go.github.io/web-release-gates/ --site
```

To check a whole site before you publish it, give the folder of its built HTML instead:

```sh
npx -y --allow-git=root github:mateopinto56-go/web-release-gates dist
```

It only reads, and exits with 1 if a page has a problem. It does not run scripts. In a folder, it skips the pages marked `noindex`, and if it skips every page, it gives a warning and still exits with 0. It needs git and Node 20.19+, 22.12+ or 24+, and the first time npm takes about half a minute to download it. npm 12 needs `--allow-git=root` for this.

Or [paste one page in your browser](https://mateopinto56-go.github.io/web-release-gates/try/), with nothing to install. The page of the picture is in `examples/before`, and the corrected one in `examples/after`. The photo of the bread is [from Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Bread_at_L%27Appartement_4F.jpg), CC0.

## No picture when you share your link in WhatsApp?

`link-preview` compares a page with [the list that Meta publishes](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/): the four `og:` tags inside `<head>` and in the first 300 KB, and a picture with a whole address, under 600 KB, at least 300 pixels wide and at most 4 times as wide as it is high.

```sh
npx -y --allow-git=root --package=github:mateopinto56-go/web-release-gates link-preview https://mateopinto56-go.github.io/web-release-gates/bakery/
```

Add `--site` to know which pages of a published site have a problem. Or [paste your page in the browser](https://mateopinto56-go.github.io/web-release-gates/link-preview/). It also reads a folder before you publish it, and measures the pictures that are in it. It leaves out the 404 page and the pages that only send you to another address.

It happens a lot. On 31 December 2026 we gave it the pages that people were sharing on Hacker News, one for each site. It could read 307, and 110 of them had a problem with the picture: 77 had no `og:image`, and 33 had one that does not load or that the list does not accept, for example because it weighs too much. To count them again, run `npm ci && node scripts/shared-links.js` in a copy of this repository.

## It found problems in our own pages

On 30 December 2026 we gave `seo-gate` our own 19 pages, and 17 failed. This is one of them, [the page of media-qa](https://mateopinto56-go.github.io/media-qa/), before and after:

![The page of media-qa twice. Before, seo-gate reports a title of 8 characters, no meta description and no canonical. After, it reports OK.](docs/own-page.webp)

Nobody had noticed, because you do not see these problems by looking at the page. Now the script that builds the page runs `seo-gate` too, and [stops if it fails](https://github.com/mateopinto56-go/media-qa/blob/main/scripts/build-pages.sh). The design is new as well, but `seo-gate` did not ask for it: it does not look at that.

## The tools

| Tool | What it checks |
| --- | --- |
| `seo-gate` | Per page: title and meta description (presence, length range, not cut off with an ellipsis), one `rel=canonical` (absolute https), exactly one `<h1>`, `lang`, images with `alt`, JSON-LD is valid JSON; across the site: duplicate titles and descriptions and, with `--site`, pages of the sitemap that do not open. |
| `link-preview` | Why a shared link has no title or no picture in WhatsApp: `og:title`, `og:description`, `og:url` and `og:image`, and the weight and size of the picture. |
| `llms-txt` | `generate` an `llms.txt` from the title and description of every page that has a title and may be indexed, or `check` an existing file against the format. |
| `ai-readiness` | `robots.txt` (access of named crawlers, `Sitemap` line), `sitemap.xml`, `llms.txt` format, and JSON-LD well-formedness (required properties per type). |
| `a11y-gate` | [axe-core](https://github.com/dequelabs/axe-core) on every page, except color contrast, which needs a real browser. Its `--self-test` proves that the gate fails on a page with seeded defects. |
| `contrast` | WCAG contrast ratio of two colors that you type, AA or AAA, normal or large text. It does not read your pages. |

## We install it for you

Rather not set it up yourself? We can do it for you:

- put the SEO, AI-readiness and accessibility gates in your site's CI so that, once blocking is enabled, a build that fails them does not get published;
- tune the thresholds and checks to your site, and start with the gates reporting only before they block anything;
- leave it tested, documented and handed over to your team.

Tell us what you run today and you get scope and timeline before any work starts: [We install it for you](https://github.com/mateopinto56-go/agent-ops-toolkit/blob/main/docs/lo-instalamos.md?utm_source=github&utm_medium=readme&utm_campaign=web-release-gates).

## Install

```sh
git clone https://github.com/mateopinto56-go/web-release-gates.git && cd web-release-gates && npm ci
node bin/seo-gate.js /path/to/your-site/dist
```

Three dependencies: `parse5`, for the five tools that read your pages, and `axe-core` and `jsdom`, only for `a11y-gate`.

Releases are also published to GitHub Packages. The registry asks you to log in even for public packages: use your GitHub username and a personal access token (classic) with `read:packages` as the password ([GitHub docs](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-npm-registry)).

```sh
npm login --scope=@mateopinto56-go --auth-type=legacy --registry=https://npm.pkg.github.com
npm install --save-dev --@mateopinto56-go:registry=https://npm.pkg.github.com @mateopinto56-go/web-release-gates
./node_modules/.bin/seo-gate dist
```

The other tools are in the same folder: `link-preview`, `llms-txt`, `ai-readiness`, `a11y-gate` and `contrast`.

Do not use `npx seo-gate`: if this package is not installed in the current folder, `npx` can download the unrelated `seo-gate` package from npmjs.com. The same goes for `ai-readiness`, `a11y-gate` and `contrast`, which are also other authors' packages there.

## Examples

The page with problems and then the corrected one:

![Terminal: seo-gate finds the four problems in examples/before, and says OK for examples/after](docs/demo.gif)

`dist` is not part of this repository: it is the build output of your own site. Replace `dist` with the folder that holds your built HTML (if it does not exist, `seo-gate` says so and exits `2`).

```sh
node bin/seo-gate.js dist --config examples/gate.example.json
node bin/llms-txt.js generate dist --site-url https://example.com --name "Example" --summary "What the site is." --out dist/llms.txt
node bin/llms-txt.js check dist/llms.txt
node bin/ai-readiness.js dist --require-llms
node bin/a11y-gate.js --self-test && node bin/a11y-gate.js dist --min-impact serious
node bin/contrast.js "#767676" "#ffffff" --level AA
```

## Options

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

- `--json` prints the result as JSON. An option can also be written as `--option=VALUE`.
- With an address, `seo-gate` checks that one page as the server sends it, also if it is marked `noindex`. Then it gives a warning too, because search engines will not show that page: it looks at `<meta name="robots">`, `<meta name="googlebot">` and the `X-Robots-Tag` header. It follows the redirects of the server, but not the links of the page. Some sites answer 403 to programs: open the page, copy its HTML and [paste it in the browser version](https://mateopinto56-go.github.io/web-release-gates/try/).
- With `--site`, `seo-gate` and `link-preview` read the sitemap that `robots.txt` names, or `sitemap.xml`, and up to 200 of its pages, four at a time; `--max` gives another number. For an address below the root that has its own `sitemap.xml`, as `https://example.com/docs/` can have, they read only that one. A warning says how many addresses of other sites they left out. A page that the sitemap lists and does not open is a problem. Both leave out the files that are not HTML and the pages that send you to another site; `seo-gate` also skips the pages marked `noindex`, and says how many it skipped. If the sitemap has only addresses of another site, as in a test copy, they read the same paths in the address you gave.
- `seo-gate --config` changes only the values that your file names; the rest keep their defaults. `min` and `max` must be numbers. A name it does not know is ignored with a warning, and the exit code does not change: check the spelling.
- In a folder, `seo-gate` skips three kinds of page and says how many: those marked `noindex`, the error page (a file called `404.html`, or `/404/index.html`) and those that only redirect (`<meta http-equiv="refresh">` with 0 seconds and an address). Set `"skipNoindex": false` in the configuration to check them all. `llms-txt generate` always leaves them out.
- `llms-txt --optional` puts the pages whose path starts with that prefix in the `Optional` section. It can be repeated. Without `--out`, the text goes to the console. `--out` replaces the file if it exists, unless it is a page that it reads in `DIR` or a link to one: then it writes nothing and exits with `2`.
- `a11y-gate` counts problems of impact `serious` or higher unless you set `--min-impact`.
- `contrast` uses level `AA` and normal text unless you set `--level` or `--large`.

Exit codes: `0` passed, `1` problems found, `2` usage error, or a file, folder or address that cannot be read, or a file that cannot be written. Unknown options and extra arguments exit with `2`; unknown names inside `--config` only warn. Use them as CI steps.

- `ai-readiness` fails (`1`) when the `User-agent: *` group of `robots.txt` has `Disallow: /`, even if other rules let some crawlers or pages in, `sitemap.xml` or `sitemap-index.xml` does not begin and end like a sitemap (or an RSS or Atom feed), `llms.txt` is not valid or a JSON-LD block is wrong.
- A `Product` with none of `review`, `aggregateRating` and `offers` is a wrong block; if it has an `@id`, `isVariantOf` or `inProductGroupWithID`, those may be elsewhere, so it is only a warning.
- A variant that has its own page can be just its `url` here. A `Product` inside another item (not directly in `@graph`) is not checked for `review`, `aggregateRating` or `offers`.
- `ai-readiness` also only warns, and still exits with `0`, when `robots.txt`, its `Sitemap` line, the sitemap or `llms.txt` is missing; with `--require-llms`, a missing `llms.txt` is a failure.
- The access of each named crawler is only reported. A folder with no HTML pages exits with `2`.

## Rules and sources

The sources follow. The length limits, the single `<h1>` and the ellipsis check are our own rules; you can change all but the last.

- **llms.txt format:** <https://llmstxt.org>, version 2.1 (H1 name, the only required part; optional blockquote summary; optional `Base URL:` line; optional text; optional H2 sections with a list of `- [name](address): notes`, where the address can be relative). No address is opened. Version 2 took away the special meaning of the `Optional` section, but you can still have one.
- **Structured data:** <https://schema.org> (vocabulary) and Google Search Central, [Introduction to structured data](https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data) and the per-feature pages (for example [Breadcrumb](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb) and [Product](https://developers.google.com/search/docs/appearance/structured-data/product-snippet)) for the required properties in `lib/ai.js`. Google stopped showing the FAQ rich result in [May 2026](https://developers.google.com/search/updates); `FAQPage` is still checked, because one without questions says nothing.
- **Titles and descriptions:** Google Search Central, [Title links](https://developers.google.com/search/docs/appearance/title-link) and [Snippets](https://developers.google.com/search/docs/appearance/snippet). Google documents **no fixed length limit**; the default ranges (title 15-65, description 50-170) are house conventions, not Google rules. A Chinese, Japanese or Korean character counts as two, because it takes the width of two Latin ones and search results cut by width. Unique, descriptive text per page is what the documentation recommends.
- **Accepted variants:** a Review nested with `review` needs no `itemReviewed` ([review snippet](https://developers.google.com/search/docs/appearance/structured-data/review-snippet)); a Q&A page Question may have only `suggestedAnswer` ([Q&A](https://developers.google.com/search/docs/appearance/structured-data/qapage)); a carousel summary `ListItem` needs only `position` and `url` ([carousel](https://developers.google.com/search/docs/appearance/structured-data/carousel)); a fully remote `JobPosting` with `applicantLocationRequirements` needs no `jobLocation` ([job posting](https://developers.google.com/search/docs/appearance/structured-data/job-posting)); a `Product` variant with its own page may have only its `url` ([variants](https://developers.google.com/search/docs/appearance/structured-data/product-variants)); the Review of a `Product` with two or more `positiveNotes` or `negativeNotes` needs no `reviewRating` ([product snippet](https://developers.google.com/search/docs/appearance/structured-data/product-snippet)); the Question of a flashcard has `text`, not `name` ([education Q&A](https://developers.google.com/search/docs/appearance/structured-data/education-qa)); an `Event` or `LocalBusiness` in a carousel, with `url` and `image`, needs no date, place or address ([carousel, beta](https://developers.google.com/search/docs/appearance/structured-data/carousels-beta)). An article in an `ItemList` may have its `headline` as the name.
- **Canonical URLs:** Google Search Central, [Consolidate duplicate URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls).
- **Pages left out:** Google Search Central. It [does not index addresses that answer 404](https://developers.google.com/search/docs/crawling-indexing/http-network-errors), and it reads a `meta refresh` of 0 seconds as [a permanent redirect](https://developers.google.com/search/docs/crawling-indexing/301-redirects#metarefresh).
- **robots.txt:** [RFC 9309](https://www.rfc-editor.org/rfc/rfc9309) and Google's [robots.txt introduction](https://developers.google.com/search/docs/crawling-indexing/robots/intro). The crawler tokens listed in `lib/ai.js` (`GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `Claude-User`, `Claude-SearchBot`, `PerplexityBot`, `Google-Extended`, `CCBot`) are the user-agent names published by their operators; they are identifiers the checker needs, nothing else. Check each operator's documentation for the current list and replace it with `--crawlers`.
- **Accessibility:** [WCAG 2.2](https://www.w3.org/TR/WCAG22/) (contrast formula and thresholds) and axe-core's own rules.

## Limits

- These gates check format and a fixed set of rules. They do not predict rankings, citations or user experience, and only `link-preview` reads Open Graph: the four tags that WhatsApp uses.
- The HTML is read with `parse5`, which follows the HTML standard, and scripts do not run: text inside a `<script>` or a comment is not part of the page, and neither is what a script would add.
- `seo-gate` checks images and headings inside a `<select>`, because current Chrome shows them; `a11y-gate` does not see them.
- `a11y-gate` runs in jsdom, which has no layout: color-contrast is disabled there, and other rules that need rendering may not report anything (use `contrast` for known color pairs and a real browser for the rest), and it does not replace manual review with a keyboard and a screen reader.

## Also in this repository

- [`seo-es-action`](tools/seo-es-action/README.md): GitHub Action that comments on a pull request, in Spanish, the basic SEO and accessibility problems of the built pages.

## Tests

```sh
bash tests/run.sh
```

## License

MIT, see [LICENSE](LICENSE).
