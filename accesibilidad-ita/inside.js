// Runs in the sandboxed frame with the page that was pasted: checks it with axe-core and tells ita.js.
const { ids } = document.currentScript.dataset;
document.currentScript.remove();
addEventListener("load", () => {
  // Some pages stay hidden until a script of theirs runs, and here it does not: axe would skip everything
  for (const e of [document.documentElement, document.body]) { e.style.setProperty("display", "block", "important"); e.style.setProperty("visibility", "visible", "important"); }
  axe.run({ runOnly: { type: "rule", values: ids.split(" ") }, iframes: false, preload: false, resultTypes: ["violations"] })
    .then(({ violations }) => parent.postMessage({ violations: violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ html }) => ({ html })) })) }, "*"),
      (e) => parent.postMessage({ error: String(e) }, "*"));
});
