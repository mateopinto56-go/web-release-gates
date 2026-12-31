#!/usr/bin/env node
// What link-preview says about the pages that people share today: the top and the best stories of Hacker News, one for each site.
// It names no site. The figures in the README come from here: node scripts/shared-links.js
// With a file of domains, one on each line, it reads their front pages instead: node scripts/shared-links.js domains.txt
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { get } from "../bin/seo-gate.js";

const TOOL = fileURLToPath(new URL("../bin/link-preview.js", import.meta.url));
const list = async (path) => (await get(`https://hacker-news.firebaseio.com/v0/${path}.json`)).json();
// ten at a time
async function each(items, work) {
  const out = [], queue = items.entries();
  await Promise.all(Array.from({ length: 10 }, async () => { for (const [i, item] of queue) out[i] = await work(item); }));
  return out;
}
const check = (address) => new Promise((done) => {
  execFile("node", [TOOL, address, "--json"], { maxBuffer: 1e8 }, (error, out) => done(error?.code === 2 ? null : JSON.parse(out).problems));
});

async function shared() {
  const ids = [...new Set([...await list("topstories"), ...await list("beststories")])];
  const sites = new Map();
  for (const story of await each(ids, (id) => list(`item/${id}`))) {
    if (URL.canParse(story?.url)) sites.set(new URL(story.url).host.replace(/^www\./, ""), story.url);
  }
  return [...sites.values()];
}
const [file] = process.argv.slice(2);
const sites = file ? readFileSync(file, "utf8").split(/\s+/).filter(Boolean) : await shared();
// Not a front page: it only sends you to another address, it asks for a check that you are a person, or it is almost empty.
const isOther = (html) => html.length < 1500 || /http-equiv\s*=\s*["']?refresh/i.test(html)
  || (html.length < 3000 && /location(\.href)?\s*=|location\.replace/i.test(html))
  || (html.length < 20_000 && /captcha|challenge-platform|_Incapsula_|Just a moment|Access Denied|Request Rejected/i.test(html));
let other = 0;
async function front(domain) {
  for (const address of [`https://${domain}/`, `https://www.${domain}/`]) { // some only answer with www in front
    const answer = await get(address).catch(() => null), html = answer?.ok ? await answer.text().catch(() => "") : null;
    if (html === null) continue;
    if (isOther(html)) { other++; return null; }
    const problems = await check(address);
    if (problems) return Object.assign(problems, { ending: domain.split(".").slice(-2).join(".") });
  }
  return null;
}
const read = (await each(sites, file ? front : check)).filter(Boolean);
if (other) console.log(`${other} left out: they send you to another address, ask for a check or are almost empty`);
const count = (test) => read.filter((problems) => problems.some(test)).length;
const picture = count((p) => p.rule === "og:image"), none = count((p) => p.rule === "og:image" && p.message.startsWith("missing"));
console.log(`${new Date().toISOString().slice(0, 10)}: ${sites.length} sites, ${read.length} pages read, ${count(() => true)} with something to correct`);
console.log(`${picture} with a problem in the picture: ${none} have no og:image, and ${picture - none} have one that does not load or that WhatsApp's list does not accept`);
if (file) { // the same count for each ending (.com.co, .gov.co), and what is wrong with the picture
  const isPicture = (p) => p.rule === "og:image";
  for (const ending of new Set(read.map((problems) => problems.ending))) {
    const pages = read.filter((problems) => problems.ending === ending);
    const bad = pages.filter((problems) => problems.some(isPicture)).length;
    console.log(`.${ending}: ${pages.length} pages read, ${bad} with a problem in the picture (${Math.round(100 * bad / pages.length)}%)`);
  }
  const why = {};
  for (const problems of read) for (const m of new Set(problems.filter(isPicture).map((p) => p.message.replace(/".*"|: .*|\d+/g, "…")))) why[m] = (why[m] ?? 0) + 1;
  for (const [message, n] of Object.entries(why).sort((a, b) => b[1] - a[1])) console.log(`${n} · ${message}`);
}
