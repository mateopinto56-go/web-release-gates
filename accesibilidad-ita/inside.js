// Runs in the sandboxed frame with the page that was pasted: checks it with axe-core and tells ita.js.
const { ids } = document.currentScript.dataset;
document.currentScript.remove();
addEventListener("load", () => {
  axe.run({ runOnly: { type: "rule", values: ids.split(" ") }, iframes: false, preload: false, resultTypes: ["violations"] })
    .then(({ violations }) => parent.postMessage({ violations: violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ html }) => ({ html })) })) }, "*"),
      (e) => parent.postMessage({ error: String(e) }, "*"));
});
