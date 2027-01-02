export function mount({ stage, bi, run, range, find, value, on, signal, execute, view }) {
  stage.innerHTML = `
    <div class="lab-grid" data-view="trace"></div>
    <canvas data-view="scene" width="800" height="192" aria-hidden="true"></canvas>
    <div class="columns">${range("a", bi("Frame", "帧"), 0, 240, 30)}
    ${range("b", bi("Input dx", "输入 dx"), -5, 5, 1)}</div>
    <div class="actions">
      <button data-play></button>
      <button data-save>${bi("Bookmark", "记录此帧")}</button>
      <button data-restore disabled>${bi("Rewind", "回到记录帧")}</button>
      <button data-limit>${bi("Try 999", "试算 999 帧")}</button>
    </div><code class="snapshot"></code>`;
  const canvas = find("canvas");
  const ctx = canvas.getContext("2d");
  const compact = matchMedia("(max-width: 640px)");
  const play = find("[data-play]");
  const restore = find("[data-restore]");
  let atLimit = false;
  let timer, saved, current;
  function draw() {
    const dx = value("b");
    const raw = run(atLimit ? 999 : value("a"), dx);
    const frame = Number(raw.match(/frame=(\d+)/)[1]);
    find("[data-limit]").setAttribute("aria-pressed", atLimit);
    find(".slider output").value = atLimit ? "999 → " + frame : frame;
    const pos = Number(raw.match(/pos=(-?\d+)/)[1]);
    current = { frame, dx, hash: raw.split("hash=")[1] };
    if (view() === "trace") {
      const rows = [];
      for (let f = Math.max(0, frame - 3); f <= frame; f++) {
        const values = execute(f, dx)
          .split(" ")
          .map((s) => s.split("=")[1]);
        rows.push("<tr>" + values.map((v) => "<td>" + v + "</td>").join("") + "</tr>");
      }
      find(".lab-grid").innerHTML =
        "<table><thead><tr><th>" +
        bi("Frame", "帧") +
        "</th><th>x</th><th>v</th><th>Hash</th></tr></thead><tbody>" +
        rows.join("") +
        "</tbody></table>";
    }
    // Signed square-root scale keeps the first few steps visible on a fixed axis.
    const x = Math.round(400 + Math.sign(pos) * Math.sqrt(Math.abs(pos) / 144600) * 360);
    const scale = compact.matches ? 1.5 : 1;
    const height = 192 * scale;
    if (canvas.height !== height) canvas.height = height;
    ctx.setTransform(1, 0, 0, scale, 0, 0);
    ctx.fillStyle = "#171d32";
    ctx.fillRect(0, 0, 800, 192);
    ctx.fillStyle = "#7688ae";
    for (let i = 0; i < 63; i++)
      ctx.fillRect((i * 71) % 800, (i * i * 137) % 121, 2 + (i % 2), 2 + (i % 2));
    ctx.fillStyle = "#40496b";
    for (let i = 0; i < 800; i += 16) ctx.fillRect(i, 128 - ((i * 31) % 57), 16, 75);
    ctx.fillStyle = "#242e4e";
    ctx.fillRect(0, 129, 800, 63);
    ctx.fillStyle = "#82ded4";
    ctx.fillRect(0, 130, 800, 3);
    ctx.fillRect(399, 116, 2, 57);
    for (let i = 0; i < 800; i += 20) ctx.fillRect(i, 134, 1, i % 100 ? 7 : 14);
    ctx.fillStyle = "#f8a36b";
    ctx.fillRect(Math.min(x, 400), 157, Math.abs(x - 400), 4);
    ctx.save();
    ctx.translate(x, 125);
    ctx.scale(dx < 0 ? -scale : scale, 1);
    ctx.fillRect(-16, -36, 32, 28);
    ctx.fillRect(-10, -46, 4, 12);
    ctx.fillRect(-13, -48, 10, 5);
    ctx.fillStyle = "#fff3cb";
    ctx.fillRect(-12, -8, 9, 8);
    ctx.fillRect(5, -8, 9, 8);
    ctx.fillRect(-4, -31, 21, 14);
    ctx.fillStyle = "#171d32";
    ctx.fillRect(0, -28, 4, 8);
    ctx.fillRect(10, -28, 4, 8);
    ctx.restore();
    ctx.fillStyle = "#f3eacb";
    ctx.resetTransform();
    const size = compact.matches ? 30 : 20;
    ctx.font = "bold " + size + "px monospace";
    ctx.textAlign = "left";
    ctx.fillText("F " + String(frame).padStart(3, "0"), 16, size + 9);
    ctx.textAlign = "right";
    ctx.fillText("X " + pos, 784, size + 9);
    find(".snapshot").textContent = saved
      ? "F " +
        saved.frame +
        " · dx " +
        saved.dx +
        " · " +
        saved.hash +
        (saved.hash === current.hash ? " ✓" : " ≠")
      : "";
  }
  function seek(key, n) {
    const input = find("[data-sb-" + key + "]");
    input.value = n;
    input.closest("label").querySelector("output").value = n;
  }
  function pause() {
    clearInterval(timer);
    timer = null;
    play.innerHTML = bi("Play", "播放");
  }
  on(play, "click", () => {
    if (timer) return pause();
    atLimit = false;
    if (value("a") === 240) seek("a", 0);
    play.innerHTML = bi("Pause", "暂停");
    timer = setInterval(() => {
      seek("a", value("a") + 1);
      draw();
      if (value("a") === 240) pause();
    }, 1000 / 24);
  });
  on(find("[data-limit]"), "click", () => {
    pause();
    atLimit = !atLimit;
    seek("a", 240);
    draw();
  });
  on(stage, "input", (e) => {
    pause();
    if (e.target.hasAttribute("data-sb-a")) atLimit = false;
    draw();
  });
  on(find("[data-save]"), "click", () => {
    pause();
    saved = current;
    restore.disabled = false;
    draw();
  });
  on(restore, "click", () => {
    pause();
    atLimit = false;
    seek("a", saved.frame);
    seek("b", saved.dx);
    draw();
  });
  signal.addEventListener("abort", pause);
  on(window, "pagehide", pause);
  on(compact, "change", draw);
  pause();
  draw();
  return draw;
}
