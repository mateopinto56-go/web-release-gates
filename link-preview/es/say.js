// The answers of lib/share.js and of ../link-preview.js, in Spanish. tests/spanish.test.js fails when lib/share.js gets a new one.
export const ES = [
  [/^missing <meta property="(.+)">$/, 'falta <meta property="$1">'],
  [/^written as name="(.+)": it must be property=".+"$/, 'pone name="$1" y tiene que poner property="$1"'],
  [/^it is there, but empty$/, "la etiqueta está, pero vacía"],
  [/^it is outside <head>$/, "la etiqueta está fuera de <head>"],
  [/^it comes (\d+) KB into the page: WhatsApp reads the first (\d+) KB$/, "la etiqueta está a $1 KB del comienzo de la página y WhatsApp lee los primeros $2 KB"],
  [/^"([^]*)" is not a whole address, such as (\S+)$/, '"$1" no es una dirección entera, como https://example.com/pagina'],
  [/^the picture weighs (\d+) KB: it must be under (\d+) KB$/, "la foto pesa $1 KB y tiene que pesar menos de $2 KB"],
  [/^the picture is (\d+) pixels wide: it needs (\d+) or more$/, "la foto tiene $1 píxeles de ancho y necesita $2 o más"],
  [/^the picture is (\d+) by (\d+): it can be at most (\d+) times as wide as it is high$/, "la foto mide $1 por $2 y puede ser como mucho $3 veces más ancha que alta"],
  [/^the picture is an empty file$/, "el archivo de la foto está vacío"],
  [/^the file is not a picture, or it is cut short$/, "el archivo no es una foto o está cortado"],
];
const PAGE = {
  "Paste the HTML of a page first.": "Pega primero el HTML de una página.",
  "no picture": "sin foto",
  "your picture goes here": "aquí va tu foto",
  "no title": "sin título",
  "FAIL [og:title]": "El título (og:title):",
  "FAIL [og:description]": "La descripción (og:description):",
  "FAIL [og:url]": "La dirección (og:url):",
  "FAIL [og:image]": "La foto (og:image):",
  "problem(s)": "por arreglar",
  "OK: the four tags are right": "Todo bien: las cuatro etiquetas están como pide WhatsApp",
  ". Add the picture to check its size": ". Añade la foto para revisar también su tamaño",
  ", and the picture too": ", y la foto también",
  ". This page does not read the size of that kind of picture: it must be 300 pixels wide or more": ". Esta página no sabe medir ese tipo de foto: tiene que tener 300 píxeles de ancho o más",
};
export function say(text) {
  const [from, to] = ES.find(([from]) => from.test(text)) ?? [];
  return from ? text.replace(from, to) : PAGE[text] ?? text;
}
