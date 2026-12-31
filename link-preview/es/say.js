// The answers of lib/share.js and of ../link-preview.js, in Spanish. tests/spanish.test.js fails when lib/share.js gets a new one.
export const ES = [
  [/^missing <meta property="(.+)">$/, 'falta <meta property="$1">'],
  [/^written as name="(.+)": it must be property=".+"$/, 'pone name="$1" y tiene que poner property="$1"'],
  [/^it is there, but empty$/, "está, pero vacía"],
  [/^it is outside <head>$/, "está fuera de <head>"],
  [/^it comes (\d+) KB into the page: WhatsApp reads the first (\d+) KB$/, "está a $1 KB del comienzo de la página y WhatsApp lee los primeros $2 KB"],
  [/^"([^]*)" is not a whole address, such as (\S+)$/, '"$1" no es una dirección entera, como https://example.com/pagina'],
  [/^the picture weighs (\d+) KB: it must be under (\d+) KB$/, "la imagen pesa $1 KB y tiene que pesar menos de $2 KB"],
  [/^the picture is (\d+) pixels wide: it needs (\d+) or more$/, "la imagen tiene $1 píxeles de ancho y necesita $2 o más"],
  [/^the picture is (\d+) by (\d+): it can be at most (\d+) times as wide as it is high$/, "la imagen mide $1 por $2 y puede ser como mucho $3 veces más ancha que alta"],
  [/^the picture is an empty file$/, "el archivo de la imagen está vacío"],
  [/^the file is not a picture, or it is cut short$/, "el archivo no es una imagen o está cortado"],
];
const PAGE = {
  "Paste the HTML of a page first.": "Pega primero el HTML de una página.",
  "no picture": "sin imagen",
  "your picture goes here": "aquí va tu imagen",
  "no title": "sin título",
  "FAIL": "FALLO",
  "problem(s)": "problema(s)",
  "OK: the four tags are right": "BIEN: las cuatro etiquetas están como pide WhatsApp",
  ". Add the picture to check its size": ". Añade la imagen para revisar también su tamaño",
  ", and the picture too": ", y la imagen también",
  ". This page does not read the size of that kind of picture: it must be 300 pixels wide or more": ". Esta página no sabe medir ese tipo de imagen: tiene que tener 300 píxeles de ancho o más",
};
export function say(text) {
  const [from, to] = ES.find(([from]) => from.test(text)) ?? [];
  return from ? text.replace(from, to) : PAGE[text] ?? text;
}
