export function mount({ stage, bi, run, view, range, find, on, value }) {
  stage.innerHTML = `
    <div class="columns">
      <div>
        <code class="call"></code>
        ${range("a", bi("Count", "计数"), 0, 24, 4)}
      </div>
      <div class="surface"></div>
    </div>`;
  const preview = find(".surface");
  function draw() {
    const mode = ["dom", "canvas", "tty"].indexOf(view());
    const n = value("a");
    const result = run(n, mode);
    const bar = result.split("meter=")[1];
    find(".call").textContent = "ui_render(" + n + ", " + mode + ")";
    preview.dataset.mode = mode;
    if (mode === 0) {
      const cells = [...bar].map((c) => '<i class="' + (c === "█" ? "filled" : "") + '"></i>');
      preview.innerHTML =
        "<strong>" + n + '</strong><div class="meter">' + cells.join("") + "</div>";
    } else if (mode === 1) {
      preview.innerHTML = '<canvas width="480" height="188"></canvas>';
      const ctx = find("canvas").getContext("2d");
      ctx.font = "bold 46px monospace";
      ctx.fillStyle = "#eafaf8";
      ctx.fillText(String(n), 30, 74);
      [...bar].forEach((c, i) => {
        ctx.fillStyle = c === "█" ? "#50e6c5" : "#37586b";
        ctx.fillRect(30 + i * 35, 110, 29, 33);
      });
    } else {
      preview.innerHTML = "<code>$ count " + n + "<br>" + bar + "</code>";
    }
  }
  on(find("input"), "input", draw);
  draw();
  return draw;
}
