// Match engine/src/stl.mbt. The engine independently supplies the final answer.
const edges = [
  [0, 1, 2],
  [0, 2, 5],
  [1, 2, 1],
  [1, 3, 4],
  [2, 3, 1],
  [2, 4, 6],
  [3, 4, 2],
];
const points = [
  [37, 96],
  [173, 37],
  [173, 155],
  [323, 37],
  [455, 155],
];

function trace() {
  const dist = [0, Infinity, Infinity, Infinity, Infinity];
  const parent = [];
  const order = [];
  const snapshots = [];
  const save = () => snapshots.push({ dist: [...dist], parent: [...parent], order: [...order] });
  save();
  while (order.length < points.length) {
    const candidates = dist.map((_, i) => i).filter((i) => !order.includes(i));
    const node = candidates.sort((a, b) => dist[a] - dist[b])[0];
    order.push(node);
    for (const [u, v, w] of edges) {
      if (u === node && dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        parent[v] = u;
      }
    }
    save();
  }
  return snapshots;
}

export function mount({ stage, bi, run, range, find, value, on }) {
  stage.innerHTML = `
    <div class="board" data-view="graph">
      <svg viewBox="0 0 494 194" aria-hidden="true"></svg>
      <div class="dist"></div>
    </div>
    <div class="lab-grid" data-view="table"></div>
    <div class="route-status" aria-live="polite"></div>
    <div class="columns">
      ${range("a", bi("Target", "终点"), -1, 5, 4)}
      <div class="actions"><button data-back>← ${bi("Back", "后退")}</button>
      <code class="step"></code><button data-next>${bi("Step", "推进")} →</button></div>
    </div>
    <small>${bi("Final distance from the engine", "引擎算出的最终距离")}</small>`;
  const frames = trace();
  let step = 1;
  function draw() {
    const target = Math.min(4, Math.max(0, value("a")));
    const { dist, parent, order } = frames[step];
    const route = new Set();
    for (let v = target; parent[v] != null; v = parent[v]) route.add(v);
    const path = [0, ...Array.from(route).reverse()].join(" → ");
    const label = order.includes(target)
      ? bi("Shortest path", "最短路径")
      : bi("Best so far", "当前候选");
    find(".route-status").innerHTML = Number.isFinite(dist[target])
      ? label + "<code>" + path + " · " + dist[target] + "</code>"
      : bi(
          "No path to " + target + " yet. Advance one step.",
          "还没到达节点 " + target + "。再推进一步。",
        );
    const lines = edges.map(([u, v, w]) => {
      const [x, y] = points[u],
        [a, b] = points[v];
      const angle = (Math.atan2(b - y, a - x) * 180) / Math.PI;
      const length = Math.hypot(b - y, a - x) - 23;
      const onRoute = route.has(v) && parent[v] === u;
      return `<g transform="translate(${x} ${y}) rotate(${angle})" stroke="${onRoute ? "#ffcf6c" : "#87b2a6"}" stroke-width="${onRoute ? 3 : 1.5}">
        <path d="M22 0H${length}m-8 -5 8 5-8 5" fill="none"/></g>
        <text x="${(x + a) / 2}" y="${(y + b) / 2 + 5}">${w}</text>`;
    });
    const nodes = points.map(
      ([x, y], i) => `<g transform="translate(${x} ${y})">
      <circle r="20" fill="${order.includes(i) ? "#a8e0b8" : "#203f38"}" stroke="${target === i ? "#ffcf6c" : "#c6e8df"}" stroke-width="${target === i ? 4 : 2}"/>
      <text class="node" dominant-baseline="central" fill="${order.includes(i) ? "#163b32" : "#fff"}">${i}</text></g>`,
    );
    find("svg").innerHTML = lines.concat(nodes).join("");
    find(".dist").innerHTML = dist
      .map(
        (d, i) =>
          '<span class="' +
          (order.includes(i) ? "fixed" : "") +
          '">' +
          i +
          " → " +
          (isFinite(d) ? d : "∞") +
          "</span>",
      )
      .join("");
    const rows = frames.map((snapshot, i) => {
      if (i > step)
        return '<tr class="pending"><th scope="row">' + i + '</th><td colspan="5">·</td></tr>';
      const cells = snapshot.dist.map((d, j) => {
        const changed = i && frames[i - 1].dist[j] !== d;
        return (
          '<td class="' + (changed ? "changed" : "") + '">' + (isFinite(d) ? d : "∞") + "</td>"
        );
      });
      return '<tr><th scope="row">' + i + "</th>" + cells.join("") + "</tr>";
    });
    find(".lab-grid").innerHTML =
      "<table><thead><tr><th>" +
      bi("Step", "步数") +
      "</th>" +
      points.map((_, i) => "<th>" + i + "</th>").join("") +
      "</tr></thead><tbody>" +
      rows.join("") +
      "</tbody></table>";
    find(".step").textContent = step + " / 5";
    find("[data-back]").disabled = !step;
    find("[data-next]").disabled = step === frames.length - 1;
    run(value("a"));
  }
  on(find("[data-next]"), "click", () => {
    step++;
    draw();
  });
  on(find("[data-back]"), "click", () => {
    step--;
    draw();
  });
  on(find("input"), "input", draw);
  draw();
}
