// Match engine/src/sci.mbt. The engine independently supplies the summary line.
export function mount({ stage, bi, run, find, range, on, value }) {
  stage.innerHTML = `
    <div class="columns">${range("a", bi("Rows", "样本行数"), 8, 64, 24)}
      ${range("b", bi("Window", "滑动窗口"), 1, 8, 3)}</div>
    <div class="plot-chart" data-view="chart">
      <svg viewBox="0 0 520 184" aria-hidden="true"></svg>
      <div class="plot-legend">
        <span class="plot-raw">${bi("Raw series", "原始序列")}</span>
        <span class="plot-ma">${bi("Moving average", "滑动均值")}</span>
        <span class="plot-pk">${bi("Peak", "峰值")}</span>
      </div>
    </div>
    <div class="lab-grid" data-view="frame"></div>
    <div class="limits"><small>${bi("Test row bounds", "测试行数边界")}</small>
      <button data-rows="2">2</button><button data-rows="99">99</button></div>`;

  function compute(rows, win) {
    const n = Math.min(64, Math.max(4, rows));
    const w = Math.min(8, Math.max(1, win));
    const xs = [];
    const ma = [];
    let sum = 0;
    let sq = 0;
    let min = Infinity;
    let peak = -1;
    let peakIdx = 0;
    for (let i = 0; i < n; i++) {
      const v = (i * 29 + 17) % 100;
      xs.push(v);
      sum += v;
      sq += v * v;
      if (v < min) min = v;
    }
    for (let i = 0; i < n; i++) {
      const start = Math.max(0, i + 1 - w);
      let acc = 0;
      for (let j = start; j <= i; j++) acc += xs[j];
      const avg = acc / (i - start + 1);
      ma.push(avg);
      if (avg > peak) {
        peak = avg;
        peakIdx = i;
      }
    }
    const mean = sum / n;
    const rms = Math.sqrt(sq / n);
    return { n, w, xs, ma, min, mean, peak, peakIdx, rms };
  }

  function draw(rowsOverride) {
    const rows = rowsOverride ?? value("a");
    const win = value("b");
    run(rows, win);
    const { n, w, xs, ma, min, mean, peak, peakIdx, rms } = compute(rows, win);
    const padL = 36;
    const padR = 14;
    const padT = 14;
    const padB = 24;
    const plotW = 520 - padL - padR;
    const plotH = 184 - padT - padB;
    const px = (i) => padL + (n === 1 ? 0 : (i / (n - 1)) * plotW);
    const py = (v) => padT + (1 - v / 100) * plotH;

    const grid = [0, 25, 50, 75, 100]
      .map((tick) => {
        const y = py(tick).toFixed(1);
        return `<line x1="${padL}" y1="${y}" x2="${520 - padR}" y2="${y}" class="grid-line"/>
          <text x="${padL - 6}" y="${Number(y) + 4}" class="axis-tick">${tick}</text>`;
      })
      .join("");
    const rawPts = xs.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(" ");
    const maPts = ma.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(" ");
    const dots = xs
      .map(
        (v, i) =>
          `<circle cx="${px(i).toFixed(1)}" cy="${py(v).toFixed(1)}" r="2.2" class="raw-dot"/>`,
      )
      .join("");
    const pkX = px(peakIdx).toFixed(1);
    const pkY = py(peak).toFixed(1);
    find("svg").innerHTML = `
      ${grid}
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" class="axis-line"/>
      <line x1="${padL}" y1="${padT + plotH}" x2="${520 - padR}" y2="${padT + plotH}" class="axis-line"/>
      <polyline points="${rawPts}" fill="none" class="raw-line"/>
      ${dots}
      <polyline points="${maPts}" fill="none" class="ma-line"/>
      <circle cx="${pkX}" cy="${pkY}" r="5" class="peak-dot"/>`;

    find(".lab-grid").innerHTML = `<table>
      <thead><tr>
        <th>rows</th><th>window</th><th>min</th><th>mean</th><th>ma_peak</th><th>rms</th>
      </tr></thead>
      <tbody><tr>
        <td>${n}</td><td>${w}</td><td>${min.toFixed(1)}</td>
        <td>${mean.toFixed(1)}</td><td class="changed">${peak.toFixed(1)}</td><td>${rms.toFixed(1)}</td>
      </tr></tbody></table>`;
  }

  const limits = stage.querySelectorAll("[data-rows]");
  let override;
  function setOverride(n) {
    override = n;
    limits.forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.rows) === n));
    find(".slider output").value = n ?? value("a");
    draw(n);
  }
  limits.forEach((b) =>
    on(b, "click", () =>
      setOverride(Number(b.dataset.rows) === override ? undefined : Number(b.dataset.rows)),
    ),
  );
  on(stage, "input", (e) => {
    if (e.target.hasAttribute("data-sb-a")) setOverride(undefined);
    else draw(override);
  });
  draw();
}
