// What the page to paste says about Google, in Spanish: a headline and then [what it found, what to do].
// "hides" is true when the page has noindex. tests/google.test.js asks for every answer.
export function answers(page, hides) {
  const [address, ...more] = page.canonicals;
  return [
    hides ? "Esta página pide no salir en Google" : "En su código nada le pide a Google que la deje fuera",
    ...hides ? [["Dice noindex o none.", "Quita el ajuste que está arriba o borra esa línea, y pide otra vez la indexación."]] : [],
    ...page.redirects ? [["Manda a otra dirección.", "Revisa la página a la que lleva, que es la que Google puede mostrar."]] : [],
    more.length ? ["Da varias direcciones buenas (canonical).", "Deja solo una."]
      : address ? [`Dice que su dirección buena es ${address}`, "· Si no es la tuya, Google puede mostrar esa otra."]
      : ["No dice cuál es su dirección buena (canonical).", "Si abre con varias direcciones, Google elige una."],
    ...page.title ? [] : [["No tiene título.", "Escríbelo en <title>: qué haces y dónde."]],
    ...page.description ? [] : [["No tiene descripción.", 'Escríbela en <meta name="description">: una o dos frases que den ganas de entrar.']],
    ...hides || page.redirects ? [] : [["Si Google no la tiene,", "mira los pasos 3 y 4 de arriba."]],
  ];
}
