#!/usr/bin/env node
// What link-preview says about the pages that people share today: the front page and the best stories of Hacker News, one for each site.
// It names no site. The figures in the README come from here: node scripts/shared-links.js
import { execFile } from "node:child_process";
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

const ids = [...new Set([...await list("topstories"), ...await list("beststories")])];
const sites = new Map();
for (const story of await each(ids, (id) => list(`item/${id}`))) {
  if (URL.canParse(story?.url)) sites.set(new URL(story.url).host.replace(/^www\./, ""), story.url);
}
const read = (await each([...sites.values()], check)).filter(Boolean);
const count = (test) => read.filter((problems) => problems.some(test)).length;
const picture = count((p) => p.rule === "og:image"), none = count((p) => p.rule === "og:image" && p.message.startsWith("missing"));
console.log(`${new Date().toISOString().slice(0, 10)}: ${sites.size} sites, ${read.length} pages read, ${count(() => true)} with something to correct`);
console.log(`${picture} with a problem in the picture: ${none} have no og:image, and ${picture - none} have one that does not load or that WhatsApp's list does not accept`);
