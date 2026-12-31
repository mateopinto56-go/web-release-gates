#!/usr/bin/env node
// link-preview DIR|URL [--site [--max N]] [--json]
// Says why a link has no picture or no title when somebody shares it in WhatsApp: the four Open Graph tags of every page of a built site,
// of the one page at a web address or, with --site, of the pages in the sitemap of that site, and the file of the picture. Exit 0 clean, 1 problems found, 2 usage or read error.
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { SITE, main, readArgs, sitePages } from "../lib/args.js";
import { notIndexed } from "../lib/rules.js";
import { readPages } from "../lib/html.js";
import { checkImage, checkShare, isAbsolute } from "../lib/share.js";
import { fetchPage, fetchSite, get, inFours } from "../lib/site.js";

const USAGE = "usage: link-preview DIR|URL [--site [--max N]] [--json]";
const plain = (path) => { try { return decodeURIComponent(path).normalize("NFC"); } catch { return path; } };

// The file of a picture inside the built folder. A site can live below a path (/docs/): the address of the page and its place in the
// folder say which. undefined: it is on another site, or the two do not fit together. null: it should be here and it is not.
function localPicture(dir, page, address) {
  const picture = new URL(address), path = plain(picture.pathname), route = plain(page.route).replace(/\/$/, "");
  const places = [`${route}/index.html`, `${route}/index.htm`, ...(route ? [`${route}.html`, `${route}.htm`] : []), route];
  for (const own of [page.share["og:url"]?.content, page.canonicals[0]].filter(isAbsolute)) {
    const home = plain(new URL(own).pathname).replace(/\/$/, "");
    const place = places.find((p) => home.endsWith(p));
    if (new URL(own).host !== picture.host || place === undefined) continue;
    const prefix = home.slice(0, home.length - place.length);
    if (!path.startsWith(`${prefix}/`)) continue; // the same host, but another site
    // the second one: a home page that is a copy of /en/ and gives the address of /en/
    return [path.slice(prefix.length), path].flatMap((p) => [join(dir, p), join(dir, p).normalize("NFD")])
      .find((f) => !relative(dir, f).startsWith("..") && existsSync(f) && statSync(f).isFile()) ?? null;
  }
  return undefined;
}

async function fetchPicture(address) {
  const res = await get(address);
  const type = res.headers.get("content-type") ?? "";
  if (res.ok && /^image\//i.test(type)) return new Uint8Array(await res.arrayBuffer());
  await res.body?.cancel();
  throw new Error(res.ok ? `its address does not answer with a picture (${type || "no content type"})` : `the server answered ${res.status}`);
}

export async function run(argv) {
  const args = readArgs(argv, { ...SITE, json: { type: "boolean" } }, 1, USAGE);
  if (!args) return 2;
  const [target] = args.operands;
  if (!target) { console.error(USAGE); return 2; }
  const isAddress = /^https?:\/\//i.test(target);
  if (!isAddress && !(existsSync(target) && statSync(target).isDirectory())) {
    console.error(`"${target}" is not a folder. For a web page, give its whole address, with http:// or https://\n${USAGE}`);
    return 2;
  }
  const max = sitePages(args.values, isAddress, USAGE);
  if (!max) return 2;
  let pages, ofSitemap = [];
  try {
    if (args.values.site) ({ pages, problems: ofSitemap } = await fetchSite(target, max));
    else pages = isAddress ? [await fetchPage(target)] : readPages(target);
    // nobody shares the error page or a page that only sends you to another address
    if (!isAddress || args.values.site) pages = pages.filter((p) => ![ "404", "redirect" ].includes(notIndexed(p)));
  } catch (e) {
    if (!isAddress) throw e;
    console.error(`cannot read ${target}: ${e.cause?.message || e.cause?.code || e.message}`);
    return 2;
  }
  if (pages.length === 0) { console.error("no HTML pages found in " + target); return 2; }
  // each picture once: many pages can share one
  const addresses = isAddress ? [...new Set(pages.map((p) => p.share["og:image"]?.content).filter(isAbsolute))] : [];
  const pictures = new Map(await inFours(addresses, async (a) => [a, await fetchPicture(a).then(checkImage).catch((e) => e)]));
  const problems = [...ofSitemap], elsewhere = new Set(), unread = new Set();
  for (const page of pages) {
    const found = checkShare(page.share);
    const address = page.share["og:image"]?.content;
    if (isAbsolute(address)) {
      try {
        const file = isAddress ? null : localPicture(target, page, address);
        if (file === undefined) elsewhere.add(address);
        else if (!isAddress && file === null) throw new Error(`"${address.slice(0, 120)}" is not in the folder`);
        else {
          const picture = isAddress ? pictures.get(address) : checkImage(readFileSync(file));
          if (picture instanceof Error) throw picture;
          found.push(...picture.problems);
          if (!picture.measured && !picture.problems.length) unread.add(address);
        }
      } catch (e) {
        if (e.syscall && !isAddress) throw e;
        found.push({ rule: "og:image", message: `the picture cannot be read: ${e.cause?.message || e.cause?.code || e.message}` });
      }
    }
    problems.push(...found.map((p) => ({ route: page.route, ...p })));
  }
  if (args.values.json) console.log(JSON.stringify({ pages: pages.length, notMeasured: [...elsewhere, ...unread], problems }, null, 2));
  else {
    for (const p of problems) console.log(`FAIL ${p.route} [${p.rule}] ${p.message}`);
    const note = (elsewhere.size ? `, ${elsewhere.size} picture(s) that may be on another site not measured: check them with their page's address` : "")
      + (unread.size ? `, ${unread.size} picture(s) with a size that this tool does not read, such as SVG or AVIF` : "");
    console.log(problems.length ? `${problems.length} problem(s) in ${pages.length} page(s)${note}` : `OK: ${pages.length} page(s) checked${note}`);
  }
  return problems.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(run, USAGE);
