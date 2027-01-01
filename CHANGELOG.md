# Changelog

What changed in each release, newest first. Versions follow [Semantic Versioning](https://semver.org).

## [v0.13.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.13.0) - 2027-01-01

- New: `seo-gate ADDRESS --site` checks a whole site that is already published. It reads the pages in its sitemap, 200 at most unless you set `--max`, and finds what one page cannot show: titles and descriptions that are repeated, and pages of the sitemap that do not open. Before, it checked one page of a published site, and a whole site only from its folder.
- New: `link-preview ADDRESS --site` does the same, and says which pages of a site have no title or no picture when somebody shares them in WhatsApp. It asks for each picture once.
- Our own pages have a sitemap, and their own copy of the picture for when somebody shares them.

## [v0.12.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.12.0) - 2027-01-01

- New: [the nine questions about web accessibility of the ITA](https://mateopinto56-go.github.io/web-release-gates/accesibilidad-ita/), a page in Spanish for the public bodies of Colombia, which answer them every year. It reads the HTML you paste with axe-core and says, for each question, what to correct and what a person has to look at.

## [v0.11.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.11.0) - 2026-12-31

- `seo-gate` warns when the page of an address asks search engines not to show it, with `noindex` in `<meta name="robots">`, in `<meta name="googlebot">` or in the `X-Robots-Tag` header. Before, it checked that page and did not say it.
- With a folder, `seo-gate` gives a warning when it checked no page because of `noindex`. It happens when a site is published with the setting of its test copy.
- Both warnings go to the error output. They do not change the exit code or `--json`.
- A page with several `<meta name="robots">` counts as `noindex` when any of them says it, as search engines do. Only the first was read, so `seo-gate` checked that page and `llms-txt` put it in the list.
- `a11y-gate` reads a page whose styles say `border: inherit`, or `border-left: 1px solid var(--line)`, next to another border property. On some of those it stopped with `Cannot create property 'border-width' on string`.
- New: [the page to check a link, in Spanish](https://mateopinto56-go.github.io/web-release-gates/link-preview/es/).
- New: [why a site is not in Google](https://mateopinto56-go.github.io/web-release-gates/no-aparece-en-google/), a page in Spanish that also reads the HTML you paste.
- New: [how many of the most visited sites in Colombia have a problem with the picture that WhatsApp shows](https://mateopinto56-go.github.io/web-release-gates/estudio-colombia/), a study in Spanish with its data and its method.
- The pages to try a tool select their example at the first click, and say so when what you paste is not HTML.
- `node scripts/shared-links.js FILE` counts the domains of a list, one in each line, instead of the pages that people were sharing that day.

## [v0.10.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.10.0) - 2026-12-31

We gave `link-preview` the pages that people were sharing that day, one for each site. It read 307, and 110 had a problem with the picture. What we corrected on the way:

- `link-preview` says that a JPEG is cut short also when a camera left a small one inside it.
- With a web address, `link-preview` asks for the picture with its name, as it does for the page. Some servers answered 403 to a request with no name, and a picture that works was reported as unreadable.
- When a server answers 401, 402, 403 or 429 to the request for the page, `seo-gate` and `link-preview` say what it may mean and what to do: give the folder of the site instead.
- The two pages to try the tools, [`seo-gate`](https://mateopinto56-go.github.io/web-release-gates/try/) and [`link-preview`](https://mateopinto56-go.github.io/web-release-gates/link-preview/), open with their example already checked. Before, the answer came only after you pressed the button.
- `ws`, which comes with `jsdom`, goes from 8.23.1 to 8.23.4, which fixes [GHSA-8862-65x6-997w](https://github.com/websockets/ws/security/advisories/GHSA-8862-65x6-997w) and [GHSA-25qv-j4h4-x525](https://github.com/websockets/ws/security/advisories/GHSA-25qv-j4h4-x525). Only `a11y-gate` loads it.
- New: `node scripts/shared-links.js` makes that count again. The README and [the page to check a link](https://mateopinto56-go.github.io/web-release-gates/link-preview/) say it.

## [v0.9.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.9.0) - 2026-12-31

- New: `link-preview DIR|URL` says why a link has no title or no picture when somebody shares it in WhatsApp. It checks the four `og:` tags and the file of the picture against [the list that Meta publishes](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/).
- New: [a page to check that in the browser](https://mateopinto56-go.github.io/web-release-gates/link-preview/), with the card that the tags ask for.
- With a web address, `seo-gate` finds the character set with the same HTML parser as everything else. Text such as `charset=` or `<!--` inside another attribute could give it the wrong one.
- The message about an unknown language shows the value that the page has, for example `und-Latn`.

## [v0.8.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.8.0) - 2026-12-30

- `seo-gate` reports `lang="und"`. It means that the language is unknown, and it passed before. A site that has it fails now: write the language of the page, or set `"requireLang": false`.
- With a web address, `seo-gate` takes the character set only from the header or from a `<meta>`. A `charset` in a `<script>` or in a comment before the `<meta>` could make it misread the accents and count a wrong title length.
- The two pages of this repository pass `seo-gate` now, and they are not published if they fail. The README page said `lang="und"`, and [the one to try it](https://mateopinto56-go.github.io/web-release-gates/try/) had no description and no canonical.

## [v0.7.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.7.0) - 2026-12-30

- New: `seo-gate` takes a web address, for example `seo-gate https://example.com/`. It checks that one page as the server sends it, also if it is marked `noindex`. An address that cannot be read, or that is not an HTML page, exits with 2 and the reason.
- New: `npx -y --allow-git=root github:mateopinto56-go/web-release-gates ADDRESS` runs `seo-gate` from any folder, without installing it first.
- If the folder does not exist, `seo-gate` says so. Before, it printed only its usage.
- The README starts with a picture of what it does, and its first command works in an empty folder.

## [v0.6.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.6.0) - 2026-12-30

- New: [`seo-es-action`](tools/seo-es-action/README.md), a GitHub Action that comments on a pull request, in Spanish, the basic SEO and accessibility problems of the built pages.
- New: a [page](https://mateopinto56-go.github.io/web-release-gates/try/) to try `seo-gate` in the browser, with nothing to install.
- `seo-gate` reported problems in `404.html` and in the pages that only redirect, which most static site generators build and search engines do not index. It skips them now and counts them with the `noindex` ones, so a site that failed only because of them passes. To check them too, set `"skipNoindex": false`.
- `seo-gate` counted a Chinese, Japanese or Korean character as one, although it is as wide as two Latin ones. Good titles in those languages failed as too short and long ones passed. It counts them as two now.
- `llms-txt generate` listed those pages, for example "Page not found" and "Redirecting...". It leaves them out now.
- `llms-txt check` and `ai-readiness` follow version 2.1 of the [llms.txt format](https://llmstxt.org/changes.html), from November 2026. They rejected relative addresses such as `/guide.md`, so the example of the format itself failed.
- They also rejected names with brackets (`operator[]`), addresses with parentheses and lists written with `*` or `+`, and took a `# comment` inside a code block for a second title. All of these pass now.
- They report these, which passed before: a `Base URL:` line without a complete web address; a code block that is never closed; a link whose brackets or parentheses do not match, because Markdown does not read it as a link; a link to an address that is not valid, such as `https://<app>.example.com/`; a `*` or `+` item under an H2 that is not a link; and a section whose only links are inside a code block. A file with one of them fails now, so check yours before you update.
- `ai-readiness` read `Disallow: *` as no rule, so a crawler blocked that way was listed as `allowed`. Google's own parser takes it as every page, and so does this check now.
- It did not recognize a crawler written with its version or a wildcard (`User-agent: GPTBot/1.0`, `GPTBot*`). It does now, and `User-agent: * (all)` is read as `*`. When `Allow` and `Disallow` both cover every page, the longest wins, as in [RFC 9309](https://www.rfc-editor.org/rfc/rfc9309#section-2.2.2). So a site that passed can fail now, if under `User-agent: *` it has `Disallow: *`, or `Disallow: /*` with `Allow: /`.
- The list of crawlers has two more that Anthropic publishes: `Claude-User` and `Claude-SearchBot`. They are listed for information; blocking them does not fail the check.
- `ai-readiness` rejected five examples that Google's own documentation gives as complete. They pass now: a `Product` variant with only the `url` of its page, the `Review` of a `Product` with two pros or cons and no rating, the `Question` of a flashcard, which has `text` and no `name`, and an `Event` or a `LocalBusiness` in a carousel, with `url` and `image` but no date, place or address.
- A list of articles (`ItemList`) passes when each article has its `headline`. It asked for a `name`.
- A long output sent to another program (`seo-gate dist --json | jq`) could arrive cut short, with no error. It arrives whole now.
- If the output cannot be written, for example because the disk is full, the tools could exit with 0 and say nothing. They print the reason and exit with 2 now.
- `--help` and `-h` print how to use each tool. They were an error: `Unknown option '--help'`.

## [v0.5.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.5.0) - 2026-12-23

Two checks of `ai-readiness` that passed without looking, and a command that could destroy a page. **`ai-readiness` can fail now on a site that passed with v0.4.0**, and `llms-txt generate --out` no longer replaces a page that it reads.

### What was wrong

- If the `FILE` in `llms-txt generate DIR --out FILE` was a page in `DIR`, or a link to one, the page was lost and the command still exited with 0.
- `ai-readiness` only looked for a file called `sitemap.xml` or `sitemap-index.xml`. An empty file, plain text, an error page or a file cut in half passed.
- `ai-readiness` accepted a `Product` with only a name. Google asks for a name and at least one of `review`, `aggregateRating` and `offers`.

### What changes

- `llms-txt generate --out` leaves alone a page that it reads in `DIR`, also through a link: it writes nothing and exits with 2. **Any other file is still replaced without asking**, as before, also a page outside `DIR`, so check the name that you give it.
- A `sitemap.xml` or `sitemap-index.xml` that does not begin and end like a sitemap, or like an RSS or Atom feed, now fails `ai-readiness` (exit code 1); before, it passed. Only the first and last tags are checked, not each address. If the file cannot be read, the command exits with 2; before, it passed.
- A `Product` with a name but none of `review`, `aggregateRating` and `offers` now fails `ai-readiness` (exit code 1); before, it passed. If it has an `@id`, `isVariantOf` or `inProductGroupWithID`, the rest can be elsewhere, so it is only a warning. A `Product` inside another item (not directly in `@graph`), such as the one in a `Review`, is not checked for this.
- A folder called `sitemap.xml` counts as a missing sitemap.
- The README says that `a11y-gate` does not see images inside a `<select>`, and that Google stopped showing the FAQ rich result in May 2026. `FAQPage` is still checked.

### What you need to do

- Run `ai-readiness` again. If it fails on a `Product`, add its price, rating or reviews if you have them. Do not make them up: if you have none, that `Product` cannot get the rich result, and you can leave the block out.
- If `llms-txt generate` says that your `llms.txt` is a page of the site, it is probably a link to one. Remove the link, or write to another name.

## [v0.4.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.4.0) - 2026-12-23

Fixes checks that could give the wrong result in v0.3.0. If you use these gates in CI, update. **A misspelled option is now an error (exit code 2) instead of being ignored, so a command that passed before can stop until you correct it.**

### What was wrong

- A misspelled option was ignored. `ai-readiness dist --require-llm` passed without asking for `llms.txt`.
- `seo-gate` with a length limit that is not a number, such as `"65 letters"`, stopped checking that limit and passed.
- `seo-gate` read tags inside HTML comments. A page whose only `<title>` was commented out passed that check, and a commented-out `<h1>` counted as a second one.
- `llms-txt generate` could write a file that `llms-txt check` rejects, and exit with 0.
- `a11y-gate --min-impact` with a misspelled or capitalized value, such as `Critical`, reported every problem, minor ones too.
- `ai-readiness` on a folder with no HTML pages, such as `public/` given instead of `dist/`, passed without checking anything.
- `seo-gate` counted the pages it skips because of `noindex` as checked, so a site published by mistake with `noindex` on every page got "OK: 1 page(s) checked".
- `ai-readiness` and `seo-gate` did not see a JSON-LD block whose `type` has no quotes, so broken JSON inside it passed. The same happened with a `>` in an attribute before `type`.
- A `>` inside a quoted attribute ended the tag: a description with `>` was read only in part. `llms-txt generate` wrote it cut, too.
- `seo-gate` counted `<img alt>`, a valid empty `alt`, as an image without `alt`.
- `seo-gate` read tags written inside a `<script>` or a `<textarea>` as part of the page.
- `llms-txt check` and `ai-readiness` rejected an `llms.txt` with only the H1, or one that starts with a byte-order mark. The format allows both.
- Wrong arguments, a bad configuration file or a path that cannot be read or written could end in a stack trace and exit code 1, which means "problems found".

### What changes

- In the five tools, an option that does not exist or an extra argument is a usage error: the message names it, and the exit code is 2. A missing value or a path that cannot be read or written also exits with 2.
- The five tools now read `--option=VALUE`. Before, they ignored it: `contrast --level=AAA` checked AA.
- In the `seo-gate` configuration, `min` and `max` must be numbers. A number written as text, such as `"65"`, still works. A misspelled name inside the configuration file is still ignored, but now a warning names it. The exit code does not change.
- `a11y-gate DIR --self-test` is an error: it ran the self-test and never checked the folder. Run them as two commands.
- Pages are now read with an HTML parser, `parse5`, instead of regular expressions. `a11y-gate` already used it. Comments are left out, also those inside `<noscript>`; the rest of a `<noscript>` is still checked.
- What the standard does not read as a tag no longer counts: anything inside a comment, a `<script>`, `<style>`, `<title>`, `<textarea>`, `<iframe>`, `<noembed>`, `<noframes>` or `<xmp>`, after a `<plaintext>`, or inside an attribute, also when its closing quote is missing.
- Tags out of place are read where the standard puts them. A `<meta name="robots">` loose inside a table goes before the table, a second `<html lang>` counts if the first one has no `lang`, and the tags that follow a `<col>` at the start of a `<template>` are left out.
- `&eacute;` and other named characters now count as the character they stand for, not letter by letter. A title or a description near a length limit can now pass or fail.
- The `<title>` of an SVG no longer counts as the title of the page.
- `llms-txt generate` checks its own output. If it is not valid, it writes nothing and exits with 1, and names any page whose address it cannot list. `--site-url` must start with `http://` or `https://`.
- `llms-txt check` and `ai-readiness` no longer ask for a summary or for H2 sections in `llms.txt`: the format requires only the H1. A heading written as `##Docs`, without the space, is read as free text. `llms-txt generate` now refuses to write a file with no pages.
- `ai-readiness` on a folder with no HTML pages now exits with 2; before, it passed.
- `seo-gate` says how many pages it skipped because of `noindex`. In `--json`, `pages` now counts only the pages it checked, and `skipped` is new. The exit code does not change. To check those pages, set `"skipNoindex": false` in the configuration.
- JSON-LD blocks are read with or without quotes around their `type`.
- A script with `data-type="application/ld+json"` is no longer read as JSON-LD: it is another attribute, not `type`.
- Inside `<svg>` or `<math>`, a `<!--` starts a comment even in a `<style>`, a `<script>` or a `<title>`, as the HTML standard says. The same happens after a `<col>` at the start of a `<template>`. Tags after it, up to the next `-->` or the end of the page, are not checked. The HTML inside a `<foreignObject>` is read as usual.
- Known limit: `a11y-gate` does not see an image inside a `<select>`, although current Chrome shows it. `seo-gate` does check it. That has not changed.
- Known limit, also in v0.3.0: `llms-txt generate --out FILE` replaces that file even if it is one of the site's pages, or a link to one. Write to a name that is neither, such as a new `dist/llms.txt`.
- `--min-impact` accepts capitals, and an unknown value is a usage error.
- The README lists every option and says what `ai-readiness` only warns about: a missing `robots.txt`, `Sitemap` line, sitemap or `llms.txt` still exits with 0. That has not changed. Use `--require-llms` to require `llms.txt`.

### What you need to do

- Run your commands again. If one exits with 2, read the message: it names the option that does not exist or the extra argument, or shows the correct usage.
- If you wrote options as `--option=VALUE`, check the result again: they count now.
- If your `seo-gate` configuration uses `null` to switch off a minimum length, write `0`.
- Run `seo-gate` and `ai-readiness` again. A page can fail now if its title, description, canonical link or `<h1>` was only inside a comment or a script, or if it has a broken JSON-LD block that was not seen before. A page whose `noindex` was only inside a comment or a script is no longer skipped.
- If you use `llms-txt generate`, generate the file again: descriptions with `>` were cut, and `&eacute;` was written as it is.
- If a script reads `pages` from `seo-gate --json`, add `skipped` to get the old number.
- If your script passes a site address without `https://` to `llms-txt generate`, add it.
- If your script treats exit code 1 as the only failure, include 2.

Thanks to @brevitywithorion and @Sjehd, who wrote a large part of this release: @brevitywithorion the comments, `--min-impact` and the argument errors of `seo-gate` and `ai-readiness`, and @Sjehd the checks in `llms-txt generate` and the first version that rejected unknown options there.

## [v0.3.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.3.0) - 2026-12-22

### Security update for `a11y-gate`: it no longer installs a version of parse5 with a known vulnerability

**What changed.** jsdom goes from 26 to 27.4, and with it parse5 from 7.3.0 to 8.1.1. parse5 7.3.0 has a known problem ([GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84), rated high). We found no page file that triggers it through `a11y-gate`, but `npm audit` reported it. The new version also fixes crashes and very slow parsing on some pages.

**You need Node 20.19 or later in the 20 line, 22.12 or later in the 22 line, or 24+.** `a11y-gate` no longer runs on Node 18, 20.0 to 20.18, or 22.0 to 22.11.

**You may also notice.** `a11y-gate` may no longer report problems in elements that browsers hide by default, such as `<rp>` or a closed popover (for example `<div popover>`). Those problems are still there when the popover opens, so check open popovers in a real browser. It can also report a few problems it missed before: an `<img hidden="until-found">` without `alt`, or a `<marquee style="overflow:hidden">`.

The other gates do not use jsdom.

## [v0.2.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.2.0) - 2026-12-20

First release published to GitHub Packages.

## [v0.1.0](https://github.com/mateopinto56-go/web-release-gates/releases/tag/v0.1.0) - 2026-12-11

### What's Changed
- Enable Dependabot and fix test command on Node 22 ([#1](https://github.com/mateopinto56-go/web-release-gates/pull/1))
- Add CONTRIBUTING guide ([#4](https://github.com/mateopinto56-go/web-release-gates/pull/4))
- fix(ai-readiness): treat Disallow: /* and split same-agent groups as blocking ([#19](https://github.com/mateopinto56-go/web-release-gates/pull/19))
- chore(deps): bump actions/setup-node from 4 to 7 by dependabot[bot] ([#3](https://github.com/mateopinto56-go/web-release-gates/pull/3))
- chore(deps): bump actions/checkout from 4 to 7 by dependabot[bot] ([#2](https://github.com/mateopinto56-go/web-release-gates/pull/2))
- docs: add FUNDING.yml and an install-for-you link ([#22](https://github.com/mateopinto56-go/web-release-gates/pull/22))
