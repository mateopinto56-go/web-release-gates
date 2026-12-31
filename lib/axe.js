// Run axe-core inside jsdom. jsdom has no layout engine, so rules that need rendering (color-contrast, visual
// overlap) are disabled; use bin/contrast.js for color pairs and a real browser for the rest.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { JSDOM } from "jsdom";

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
export const IMPACT = ["minor", "moderate", "serious", "critical"];

// jsdom 27 throws on "border: inherit; border-width: 1px", and on "border-left: 1px solid var(--line); border-width: 1px".
// Without layout no rule reads a border (link-in-text-block needs innerText, which jsdom does not have), so a page that throws is read again with those at 0.
// A value ends where its declaration ends: in <img style=border:inherit alt=Logo> the alt is another attribute, and a comment that was open stays open
const BORDER = /(\bborder(?:-(?:top|right|bottom|left|width))?\s*:)((?:[^;{}"'<>!=*]|\*(?!\/)){0,600})(?=[;}!"'<]|\*\/|$)/gi;
const zero = (all, name, value) => (/^\s*(?:inherit|initial|unset|revert)\b|\bvar\(/i.test(value) ? `${name}0${value.includes("/*") ? "/*" : ""}` : all);

async function run(html) {
  const { window } = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true });
  try {
    window.eval(axeSource);
    // jsdom 27 gives marquee "overflow: hidden !important"; with no layout, axe then reads it as off-screen and skips it (inside <math> it has no style)
    for (const m of window.document.querySelectorAll("marquee")) m.style?.setProperty("overflow", "visible", "important");
    // popover only works on HTML elements, but jsdom also hides an svg or math that has it
    for (const e of window.document.querySelectorAll("svg[popover], math[popover]")) e.removeAttribute("popover");
    return (await window.axe.run(window.document, { rules: { "color-contrast": { enabled: false } } })).violations;
  } finally {
    window.close();
  }
}

export async function audit(html, { minImpact = "serious" } = {}) {
  const min = IMPACT.indexOf(minImpact);
  if (min < 0) throw new RangeError(`invalid minImpact: ${minImpact} (expected ${IMPACT.join("|")})`);
  const violations = await run(html).catch((e) => {
    const plain = html.replace(BORDER, zero);
    if (plain === html) throw e;
    return run(plain);
  });
  return violations
    .filter((v) => IMPACT.indexOf(v.impact) >= min)
    .map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length }));
}

// Deliberately broken page used by --self-test: the gate must FAIL on it.
export const BROKEN_PAGE = `<!doctype html><html><head><title>x</title></head><body>
<img src="a.png"><button></button><a href="#"></a><input type="text"></body></html>`;
