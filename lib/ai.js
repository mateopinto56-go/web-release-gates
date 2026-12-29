// Checks for crawlability by automated agents and for well-formed structured data.
// Every rule here is taken from public documentation, listed in README.md ("Rules and sources").
// They verify that files and markup are well formed; they do not predict rankings or citations.

// User-agent tokens published by the operators of these crawlers. Replace the list with your own policy if you wish.
export const AI_CRAWLERS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Google-Extended", "CCBot"];

// Required properties per type, from Google Search Central structured data documentation (rich result eligibility).
// FAQPage has no rich result since May 2026; it stays because a FAQPage without questions says nothing.
// Types not listed here are only checked for @context and @type.
export const REQUIRED = {
  FAQPage: ["mainEntity"],
  Question: ["name", "acceptedAnswer"],
  Answer: ["text"],
  BreadcrumbList: ["itemListElement"],
  ListItem: ["position", "name"],
  Product: ["name"],
  Event: ["name", "startDate", "location"],
  Recipe: ["name", "image"],
  LocalBusiness: ["name", "address"],
  Review: ["itemReviewed", "reviewRating", "author"],
  JobPosting: ["title", "description", "datePosted", "hiringOrganization", "jobLocation"],
};

// A crawler looks for its bare name: "GPTBot/1.0", "GPTBot (docs)" and "GPTBot*" all name GPTBot.
const agentName = (v) => /^(?:\*(?!\S)|[^\s/*]+)/.exec(v.toLowerCase())?.[0];

export function parseRobots(text) {
  // RFC 9309: groups of user-agent lines followed by rules; the most specific group applies to a crawler.
  const groups = [];
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.split("#")[0].trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "user-agent") {
      if (!cur || cur.rules.length) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(agentName(val));
    } else if ((key === "disallow" || key === "allow") && cur) cur.rules.push([key, val]);
  }
  const sitemaps = [...text.matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].map((m) => m[1]);
  return { groups, sitemaps };
}

// Parts of an XML file that can hold any text, each one read whole: a "<!--" in a CDATA section opens nothing, and a "]>" in a
// quoted value, a comment or an instruction does not close the DOCTYPE.
const OPAQUE = /^\ufeff|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<!DOCTYPE(?:"[^"]*"|'[^']*'|[^>["'])*(?:\[(?:"[^"]*"|'[^']*'|<!--(?:(?!-->)[\s\S])*-->|<\?(?:(?!\?>)[\s\S])*\?>|<(?!!--|\?)|[^\]"'<])*\]\s*)?>/gi;

// sitemaps.org: a sitemap begins with <urlset> (or <sitemapindex>) and ends with its closing tag; an RSS or Atom feed is also
// accepted. This finds a text, an error page or a file cut in half; it does not check each address
// or that the rest is valid XML.
export function isSitemap(text) {
  const s = text.replace(OPAQUE, "").trim();
  if (/<!--|<!\[CDATA\[|<\?/.test(s)) return false; // one that never closes: cut in half
  const root = /^<((?:[\w.-]+:)?(?:urlset|sitemapindex|rss|feed))(?=[\s/>])(?:"[^"]*"|'[^']*'|[^>"'])*>/.exec(s);
  return Boolean(root) && (root[0].endsWith("/>") ? s === root[0] : new RegExp(`</${root[1].replaceAll(".", "\\.")}\\s*>$`).test(s));
}

export function crawlerAccess(robots, agent) {
  const a = agentName(agent);
  // RFC 9309: groups naming the same agent are combined, the longest rule wins, and "allow" wins a tie.
  let matching = robots.groups.filter((g) => g.agents.includes(a));
  if (!matching.length) matching = robots.groups.filter((g) => g.agents.includes("*"));
  if (!matching.length) return "allowed (no matching group)";
  const rules = matching.flatMap((g) => g.rules);
  // "/", "/*" and "*" match every page. The RFC wants a path to begin with "/", but Google's parser takes "*" as written.
  const longest = (key) => rules.reduce((n, [k, v]) => (k === key && /^(?:\/\**|\*+)$/.test(v) ? Math.max(n, v.length) : n), 0);
  return longest("disallow") > longest("allow") ? "blocked" : "allowed";
}

const typesOf = (node) => [].concat(node["@type"] || []);
const isEmpty = (v) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

function visit(node, fn, key, parent) {
  if (Array.isArray(node)) return node.forEach((n) => visit(n, fn, key, parent));
  if (node && typeof node === "object") {
    fn(node, key, parent);
    for (const [k, v] of Object.entries(node)) visit(v, fn, k, node);
  }
}

// Cases Google documents as valid without a property of the list above (see README, "Rules and sources").
const isArticle = (item) => !isEmpty(item?.headline) && typesOf(item).some((t) => /(Article|BlogPosting)$/.test(t));

function optional(type, prop, node, key, parent) {
  const parentTypes = parent ? typesOf(parent) : [];
  // Review snippet: omit itemReviewed when the review is nested with the "review" property.
  if (type === "Review" && prop === "itemReviewed") return key === "review";
  // Carousel (beta): its events and businesses need a name, an image and an address on the web, not a date or a place.
  if ((type === "Event" || type === "LocalBusiness") && parentTypes.includes("ListItem")) return prop !== "name" && !isEmpty(node.url) && !isEmpty(node.image);
  // Product review with pros and cons, two or more in all: the rating is optional.
  if (type === "Review" && prop === "reviewRating") {
    const notes = [node.positiveNotes, node.negativeNotes].flatMap((list) => list?.itemListElement ?? []);
    return notes.length >= 2 && [...parentTypes, ...typesOf(node.itemReviewed ?? {})].includes("Product");
  }
  // Variant with its own page: here, only its address.
  if (type === "Product" && prop === "name") return isLinkToVariant(node, key);
  // Flashcards: the question is in text.
  if (type === "Question" && prop === "name") return !isEmpty(node.text) && node.eduQuestionType === "Flashcard" && parentTypes.includes("Quiz");
  // Q&A page: acceptedAnswer or suggestedAnswer. FAQ page questions still need acceptedAnswer.
  if (type === "Question" && prop === "acceptedAnswer") return !isEmpty(node.suggestedAnswer) && !parentTypes.includes("FAQPage");
  // Breadcrumb: the name may live in item. Carousel summary page: position and url only. The name of an article is its headline.
  if (type === "ListItem" && prop === "name") return Boolean(node.item?.name) || ((Boolean(node.url) || isArticle(node.item)) && parentTypes.includes("ItemList"));
  // Job posting: a fully remote job with applicantLocationRequirements needs no jobLocation.
  if (type === "JobPosting" && prop === "jobLocation") return [].concat(node.jobLocationType).includes("TELECOMMUTE") && !isEmpty(node.applicantLocationRequirements);
  return false;
}

// Product snippet: Google asks for one of these three. Only a Product at the first level of a block is checked: Google's pages
// do not say what one inside another item needs. One with an @id can be completed by another node or block, and a variant by
// its group, so there it is a warning.
const ONE_OF = ["review", "aggregateRating", "offers"];
const NEEDS_ONE = 'Product needs at least one of "review", "aggregateRating" or "offers"';
const hasOne = (node) => ONE_OF.some((prop) => !isEmpty(node[prop]));
const isBareProduct = (node, key, parent) => typesOf(node).includes("Product") && (!parent || key === "@graph") && !hasOne(node);
const isLinkToVariant = (node, key) => Boolean(node.url && (node.isVariantOf || node.inProductGroupWithID || key === "hasVariant"))
  && Object.keys(node).every((k) => /^(@.*|url|isVariantOf|inProductGroupWithID)$/.test(k));
const mayBeElsewhere = (node) => Boolean(node["@id"] || node.isVariantOf || node.inProductGroupWithID);

export function warnJsonLd(raw) {
  let data;
  try { data = JSON.parse(raw); } catch { return []; }
  const complete = new Set(), doubtful = [];
  visit(data, (node, key, parent) => {
    if (node["@id"] && hasOne(node)) complete.add(node["@id"]);
    if (isBareProduct(node, key, parent) && mayBeElsewhere(node) && !isLinkToVariant(node, key)) doubtful.push(node);
  });
  return doubtful.some((node) => !complete.has(node["@id"])) ? [NEEDS_ONE + ", unless they are elsewhere"] : [];
}

export function checkJsonLd(raw) {
  const problems = [];
  let data;
  try { data = JSON.parse(raw); } catch { return ["invalid JSON"]; }
  const roots = Array.isArray(data) ? data : [data];
  for (const root of roots) {
    if (root && typeof root === "object") {
      const ctx = JSON.stringify(root["@context"] || "");
      if (!/schema\.org/.test(ctx)) problems.push("missing @context for schema.org");
    }
  }
  visit(data, (node, key, parent) => {
    for (const t of typesOf(node)) {
      for (const prop of Object.hasOwn(REQUIRED, t) ? REQUIRED[t] : []) {
        if (isEmpty(node[prop]) && !optional(t, prop, node, key, parent)) problems.push(`${t} is missing required property "${prop}"`);
      }
    }
    if (isBareProduct(node, key, parent) && !mayBeElsewhere(node)) problems.push(NEEDS_ONE);
    if (("@context" in node || "@graph" in node) && !("@graph" in node) && typesOf(node).length === 0) problems.push("node has @context but no @type");
  });
  return [...new Set(problems)];
}
