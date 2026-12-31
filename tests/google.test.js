// The page in Spanish for a site that is not in Google.
import { test } from "node:test";
import assert from "node:assert/strict";
import { answers } from "../no-aparece-en-google/answers.js";
import { parsePage } from "../lib/html.js";

const says = (head, hides = false) => answers(parsePage(`<!doctype html><html lang="es"><head>${head}</head></html>`), hides);
const whole = '<title>Pan</title><meta name="description" content="Pan a las seis."><link rel="canonical" href="https://example.com/">';

test("a whole page gets only its address, and noindex comes first", () => {
  const [first, ...rest] = says(whole);
  assert.match(first, /nada le pide a Google/);
  assert.deepEqual(rest.map(([what]) => what), ["Dice que su dirección buena es https://example.com/"]);
  const hidden = says(whole, true);
  assert.equal(hidden[0], "Esta página pide no salir en Google");
  assert.equal(hidden[1][0], "Dice noindex.");
});

test("what is missing or repeated is said", () => {
  const all = says('<meta http-equiv="refresh" content="0; url=/new">').map(String).join("\n");
  for (const what of [/Manda a otra dirección/, /No dice cuál es su dirección buena/, /No tiene título/, /No tiene descripción/]) assert.match(all, what);
  assert.match(says(`${whole}<link rel="canonical" href="https://example.org/">`).join("\n"), /varias direcciones buenas/);
});
