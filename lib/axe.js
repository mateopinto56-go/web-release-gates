// Run axe-core inside jsdom. jsdom has no layout engine, so rules that need rendering (color-contrast, visual
// overlap) are disabled; use bin/contrast.js for color pairs and a real browser for the rest.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { JSDOM } from "jsdom";

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
export const IMPACT = ["minor", "moderate", "serious", "critical"];

// jsdom 27 throws on "border: inherit; border-width: 1px", and on "border-left: 1px solid var(--line); border-width: 1px".
// Without layout no rule reads a border (link-in-text-block needs innerText, which jsdom does not have), so those are read as 0.
// The value has to end where a declaration ends: in <img style=border:inherit alt=Logo> it is followed by another attribute, and that one stays as it is
const BORDER = /(\bborder(?:-(?:top|right|bottom|left|width))?\s*:)([^;{}"'<>!=]{0,600})(?=[;}!"'<]|$)/gi;
const zero = (all, name, value) => (/^\s*(?:inherit|initial|unset|revert)\b|\bvar\(/i.test(value) ? `${name}0` : all);

export async function audit(html, { minImpact = "serious" } = {}) {
  const min = IMPACT.indexOf(minImpact);
  if (min < 0) throw new RangeError(`invalid minImpact: ${minImpact} (expected ${IMPACT.join("|")})`);
  const dom = new JSDOM(html.replace(BORDER, zero), { runScripts: "outside-only", pretendToBeVisual: true });
  dom.window.eval(axeSource);
  // jsdom 27 gives marquee "overflow: hidden !important"; with no layout, axe then reads it as off-screen and skips it (inside <math> it has no style)
  for (const m of dom.window.document.querySelectorAll("marquee")) m.style?.setProperty("overflow", "visible", "important");
  // popover only works on HTML elements, but jsdom also hides an svg or math that has it
  for (const e of dom.window.document.querySelectorAll("svg[popover], math[popover]")) e.removeAttribute("popover");
  const results = await dom.window.axe.run(dom.window.document, { rules: { "color-contrast": { enabled: false } } });
  const violations = results.violations
    .filter((v) => IMPACT.indexOf(v.impact) >= min)
    .map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length }));
  dom.window.close();
  return violations;
}

// Deliberately broken page used by --self-test: the gate must FAIL on it.
export const BROKEN_PAGE = `<!doctype html><html><head><title>x</title></head><body>
<img src="a.png"><button></button><a href="#"></a><input type="text"></body></html>`;
