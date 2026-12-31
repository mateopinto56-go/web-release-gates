#!/usr/bin/env node
// link-preview DIR|URL [--json]
// Says why a link has no picture or no title when somebody shares it in WhatsApp: the four Open Graph tags of every page of a built site,
// or of the one page at a web address, and the file of the picture. Exit 0 clean, 1 problems found, 2 usage or read error.
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { main, readArgs } from "../lib/args.js";
import { notIndexed } from "../lib/rules.js";
import { readPages } from "../lib/html.js";
import { checkImage, checkShare, imageSize, isAbsolute } from "../lib/share.js";
import { fetchPage } from "./seo-gate.js";

const USAGE = "usage: link-preview DIR|URL [--json]";
const measure = (bytes) => ({ bytes: bytes.length, ...(imageSize(bytes) ?? { width: null, height: null }) });

// The file of a picture inside the built folder. A site can live below a path (/docs/): the address of the page and its place in the
// folder say which. undefined: the picture is on another site. null: it should be here and it is not.
function localPicture(dir, page, address) {
  const own = [page.share["og:url"]?.content, page.canonicals[0]].find(isAbsolute);
  const picture = new URL(address), home = own && new URL(own);
  if (home?.host !== picture.host) return undefined;
  const place = [page.route, `${page.route}.html`, `${page.route}index.html`].find((r) => home.pathname.endsWith(r));
  const prefix = place ? home.pathname.slice(0, -place.length) : "";
  if (!picture.pathname.startsWith(`${prefix}/`)) return undefined; // the same host, but another site
  const file = join(dir, decodeURIComponent(picture.pathname.slice(prefix.length)));
  return existsSync(file) && statSync(file).isFile() ? file : null;
}

async function fetchPicture(address) {
  const res = await fetch(address, { signal: AbortSignal.timeout(30_000) });
  const type = res.headers.get("content-type") ?? "";
  if (res.ok && /^image\//i.test(type)) return measure(new Uint8Array(await res.arrayBuffer()));
  await res.body?.cancel();
  throw new Error(res.ok ? `its address does not answer with a picture (${type || "no content type"})` : `the server answered ${res.status}`);
}

export async function run(argv) {
  const args = readArgs(argv, { json: { type: "boolean" } }, 1, USAGE);
  if (!args) return 2;
  const [target] = args.operands;
  if (!target) { console.error(USAGE); return 2; }
  const isAddress = /^https?:\/\//i.test(target);
  if (!isAddress && !(existsSync(target) && statSync(target).isDirectory())) {
    console.error(`"${target}" is not a folder. For a web page, give its whole address, with http:// or https://\n${USAGE}`);
    return 2;
  }
  let pages;
  try {
    // nobody shares the error page or a page that only sends you to another address
    pages = isAddress ? [await fetchPage(target)] : readPages(target).filter((p) => ![ "404", "redirect" ].includes(notIndexed(p)));
  } catch (e) {
    if (!isAddress) throw e;
    console.error(`cannot read ${target}: ${e.cause?.message || e.cause?.code || e.message}`);
    return 2;
  }
  if (pages.length === 0) { console.error("no HTML pages found in " + target); return 2; }
  const problems = [], elsewhere = new Set();
  for (const page of pages) {
    const found = checkShare(page.share);
    const address = page.share["og:image"]?.content;
    if (isAbsolute(address)) {
      try {
        const file = isAddress ? null : localPicture(target, page, address);
        if (file === undefined) elsewhere.add(address);
        else if (!isAddress && file === null) throw new Error(`"${address.slice(0, 120)}" is not in the folder`);
        else found.push(...checkImage(isAddress ? await fetchPicture(address) : measure(readFileSync(file))));
      } catch (e) {
        if (e.syscall && !isAddress) throw e;
        found.push({ rule: "og:image", message: `the picture cannot be read: ${e.cause?.message || e.cause?.code || e.message}` });
      }
    }
    problems.push(...found.map((p) => ({ route: page.route, ...p })));
  }
  if (args.values.json) console.log(JSON.stringify({ pages: pages.length, notMeasured: [...elsewhere], problems }, null, 2));
  else {
    for (const p of problems) console.log(`FAIL ${p.route} [${p.rule}] ${p.message}`);
    const note = elsewhere.size ? `, ${elsewhere.size} picture(s) on another site not measured: check them with their page's address` : "";
    console.log(problems.length ? `${problems.length} problem(s) in ${pages.length} page(s)${note}` : `OK: ${pages.length} page(s) checked${note}`);
  }
  return problems.length ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(run, USAGE);
