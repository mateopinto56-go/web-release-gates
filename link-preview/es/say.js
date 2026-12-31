// The answers of lib/share.js and of ../link-preview.js, in Spanish. tests/spanish.test.js fails when lib/share.js gets a new one.
export const ES = [
  [/^missing <meta property="(.+)">$/, "falta. Añade la línea de $1 que está arriba"],
  [/^written as name="(.+)": it must be property=".+"$/, 'dice name="$1". Cámbialo por property="$1"'],
  [/^it is there, but empty$/, "la etiqueta está vacía. Escribe entre las comillas lo que falta"],
  [/^it is outside <head>$/, "la etiqueta está fuera de <head>. Muévela dentro"],
  [/^it comes (\d+) KB into the page: WhatsApp reads the first (\d+) KB$/, "la etiqueta está a $1 KB del comienzo y WhatsApp solo lee los primeros $2 KB. Súbela justo después de <head>"],
  [/^"([^]*)" is not a whole address, such as (\S+)$/, '"$1" no es una dirección entera. Escríbela desde https://'],
  [/^the picture weighs (\d+) KB: it must be under (\d+) KB$/, "pesa $1 KB. Bájala a menos de $2 KB"],
  [/^the picture is (\d+) pixels wide: it needs (\d+) or more$/, "tiene $1 píxeles de ancho. Usa una de $2 o más"],
  [/^the picture is (\d+) by (\d+): it can be at most (\d+) times as wide as it is high$/, "mide $1 por $2 píxeles. Recórtala: puede ser como mucho $3 veces más ancha que alta"],
  [/^the picture is an empty file$/, "es un archivo vacío. Elige otro"],
  [/^the file is not a picture, or it is cut short$/, "el archivo no es una foto o está incompleto. Guárdala otra vez en JPG o PNG"],
];
const PAGE = {
  "Paste the HTML of a page first.": "Pega primero el HTML de una página.",
  "That is not the HTML of a page: it has no tags.": "Eso no es el código de la página. Cópialo como dice arriba.",
  "no picture": "sin foto",
  "your picture goes here": "aquí va tu foto",
  "no title": "sin título",
  "og:title": "El título (og:title)",
  "og:description": "La descripción (og:description)",
  "og:url": "La dirección (og:url)",
  "og:image": "La foto (og:image)",
  "to correct": "por arreglar",
  "Result of the example": "Resultado del ejemplo",
  "Your page": "Tu página",
  "Copied": "Copiadas",
  "OK: the four tags are right": "Todo bien: las cuatro etiquetas están como pide WhatsApp",
  ". Add the picture to check its size": ". Añade la foto para revisar también su tamaño",
  ", and the picture too": ", y la foto también",
  ". This page does not read the size of that kind of picture: it must be 300 pixels wide or more": ". Esta página no sabe medir ese tipo de foto: tiene que tener 300 píxeles de ancho o más",
};
export function say(text) {
  const [from, to] = ES.find(([from]) => from.test(text)) ?? [];
  return from ? text.replace(from, to) : PAGE[text] ?? text;
}
