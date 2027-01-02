// WCAG 2.x contrast ratio (relative luminance formula from the WCAG definition).
export function parseColor(input) {
  const s = String(input).trim().toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return [...m[1]].map((c) => parseInt(c + c, 16));
  m = /^#([0-9a-f]{6})$/.exec(s);
  if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  m = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/.exec(s)
    || /^rgb\(\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})\s*\)$/.exec(s);
  if (m) return [m[1], m[2], m[3]].map(Number).map((n) => Math.min(255, n));
  throw new Error("unsupported color: " + input);
}

export function luminance([r, g, b]) {
  const lin = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function ratio(fg, bg) {
  const a = luminance(parseColor(fg)), b = luminance(parseColor(bg));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export const THRESHOLDS = { AA: { normal: 4.5, large: 3 }, AAA: { normal: 7, large: 4.5 } };

export function passes(fg, bg, { level = "AA", large = false } = {}) {
  const need = THRESHOLDS[level][large ? "large" : "normal"];
  const r = ratio(fg, bg);
  return { ratio: Math.floor(r * 100) / 100, need, passed: r >= need };
}
