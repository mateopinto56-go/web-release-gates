// Rules for seo-gate. Thresholds are CONVENTIONS you can change, not Google requirements:
// Google documents that there is no fixed length limit for titles or descriptions (see README, "Rules and sources").
export const DEFAULTS = {
  title: { min: 15, max: 65 },
  description: { min: 50, max: 170 },
  requireCanonical: true,
  requireHttpsCanonical: true,
  requireH1: true,
  requireLang: true,
  requireUniqueTitles: true,
  requireUniqueDescriptions: true,
  requireImageAlt: true,
  skipNoindex: true,
};

const TRUNCATED = /(\u2026|\.\.\.)\s*$/;

// A title is cut by its width, and a Chinese, Japanese or Korean character is as wide as two Latin ones.
const WIDE = /[\p{Script=Han}\p{Script=Hangul}\u3000-\u33ff\ufe30-\ufe4f\uff01-\uff60\uffe0-\uffe6]/gu;
function badLength(what, text, { min, max }) {
  const n = text.replace(WIDE, "xx").length;
  return n < min || n > max ? `${what} is ${n} characters${n > text.length ? " wide, counting each Chinese, Japanese or Korean one as two" : ""} (expected ${min}-${max})` : null;
}

// "none" is the documented shorthand for "noindex, nofollow"
export const isNoindex = (robots) => /noindex|(^|,)\s*none\s*(,|$)/i.test(robots || "");

// The header that does the same as <meta name="robots">. The name of a robot at the start of a part is for the parts after it too; the hour of a date is not a name.
// ponytail: fetch joins two headers with a comma, so a noindex in a second header after a robot's name is not seen.
export function isNoindexHeader(header) {
  let forGoogle = true;
  for (const part of (header ?? "").toLowerCase().split(",")) {
    const [, name, rule] = /^\s*(?:([^\s:]*[a-z][^\s:]*)\s*:)?\s*(.*?)\s*$/.exec(part);
    if (/^(max-|unavailable_after)/.test(name)) continue; // a rule with a value, not the name of a robot
    if (name) forGoogle = name === "googlebot";
    if (forGoogle && /^(noindex|none)$/.test(rule)) return true;
  }
  return false;
}

// Why search engines do not index a page, or null. Site generators build two kinds without noindex: the error page, which is
// sent with the status 404, and a page that only sends you to another address. They are known by their name and by their <meta>.
export function notIndexed(p) {
  if (isNoindex(p.robots)) return "noindex";
  if (/\/404$|^\/404\/$/.test(p.route)) return "404";
  return p.redirects ? "redirect" : null;
}

export function checkPage(p, cfg) {
  const out = [];
  const bad = (rule, msg) => out.push({ route: p.route, rule, message: msg });
  if (cfg.skipNoindex && notIndexed(p)) return out;
  if (!p.title) bad("title", "missing <title>");
  else {
    const length = badLength("title", p.title, cfg.title);
    if (length) bad("title-length", length);
    if (TRUNCATED.test(p.title)) bad("title-truncated", "title ends with an ellipsis (looks cut off)");
  }
  if (!p.description) bad("description", "missing meta description");
  else {
    const length = badLength("description", p.description, cfg.description);
    if (length) bad("description-length", length);
    if (TRUNCATED.test(p.description)) bad("description-truncated", "description ends with an ellipsis (looks cut off)");
  }
  if (cfg.requireCanonical) {
    if (p.canonicals.length === 0) bad("canonical", "missing rel=canonical");
    else if (p.canonicals.length > 1) bad("canonical-multiple", "more than one rel=canonical");
    else if (cfg.requireHttpsCanonical && !/^https:\/\//i.test(p.canonicals[0] || "")) bad("canonical-https", "canonical is not an absolute https URL");
  }
  if (cfg.requireH1 && p.h1 !== 1) bad("h1", `expected exactly one <h1>, found ${p.h1}`);
  if (cfg.requireLang && !p.lang) bad("lang", "missing lang attribute on <html>");
  else if (cfg.requireLang && /^\s*und(-|\s*$)/i.test(p.lang)) bad("lang", `lang="${/[\w-]{1,35}/.exec(p.lang)[0]}" says that the language is unknown: write the language of the page, for example "en"`);
  if (cfg.requireImageAlt && p.imagesWithoutAlt > 0) bad("image-alt", `${p.imagesWithoutAlt} <img> without an alt attribute`);
  p.jsonld.forEach((raw, i) => {
    try { JSON.parse(raw); } catch { bad("jsonld", `JSON-LD block ${i + 1} is not valid JSON`); }
  });
  return out;
}

export function checkSite(pages, cfg) {
  const problems = pages.flatMap((p) => checkPage(p, cfg));
  const indexable = pages.filter((p) => !(cfg.skipNoindex && notIndexed(p)));
  for (const [field, flag, rule] of [["title", cfg.requireUniqueTitles, "title-duplicate"], ["description", cfg.requireUniqueDescriptions, "description-duplicate"]]) {
    if (!flag) continue;
    const seen = new Map();
    for (const p of indexable) {
      if (!p[field]) continue;
      (seen.get(p[field]) || seen.set(p[field], []).get(p[field])).push(p.route);
    }
    for (const [text, routes] of seen) if (routes.length > 1) problems.push({ route: routes.join(", "), rule, message: `same ${field} on ${routes.length} pages: "${text.slice(0, 60)}"` });
  }
  return problems;
}
