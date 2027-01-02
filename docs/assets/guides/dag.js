export function mount({ stage, bi, run, find, range, on, value }) {
  stage.innerHTML = `
    <div class="columns">${range("a", bi("Samples", "样本数"), 10, 200, 40)}
      ${range("b", bi("Temperature %", "温度 %"), 0, 100, 20)}</div>
    <div class="cells" data-view="cells">${["n", "mean", "score"]
      .map(
        (name, i) =>
          `<div><code><span>[${i + 1}] </span>${name}</code><strong></strong><i></i></div>`,
      )
      .join("")}</div>
    <div class="formula" data-view="formula"></div>
    <div class="limits"><small>${bi("Test sample bounds", "测试样本边界")}</small>
      <button data-n="0">0</button><button data-n="10001">10001</button></div>`;
  const cells = [...stage.querySelectorAll(".cells > div")];
  function draw(samples = value("a")) {
    const raw = run(samples, value("b"));
    const outputs = raw.split(" -> ").map((s) => s.split("=")[1]);
    const n = Number(outputs[0]);
    let sum = 0;
    for (let i = 1; i <= n; i++) sum += ((i * 37) % 100) / 100;
    const factor = 1 - value("b") / 400;
    find(".formula").innerHTML = [
      ["Σ x", sum.toFixed(2)],
      ["μ = Σ x / " + n, (sum / n).toFixed(5)],
      ["1 − " + value("b") + " / 400", factor.toFixed(4)],
      ["score = μ × " + factor.toFixed(4), outputs[2]],
    ]
      .map(([expr, v]) => "<div><code>" + expr + "</code><strong>" + v + "</strong></div>")
      .join("");
    cells.forEach((cell, i) => {
      const text = cell.querySelector("strong");
      if (outputs[i] === text.textContent) return;
      text.textContent = outputs[i];
      cell.querySelector("i").style.width =
        Math.min(100, parseFloat(outputs[i]) / (i ? 1 : 2)) + "%";
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        cell.animate([{ backgroundColor: "var(--wash)" }, { backgroundColor: "transparent" }], 350);
    });
  }
  const limits = stage.querySelectorAll("[data-n]");
  let override;
  function setOverride(n) {
    override = n;
    limits.forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.n) === n));
    find(".slider output").value = n ?? value("a");
    draw(n);
  }
  limits.forEach((b) =>
    on(b, "click", () =>
      setOverride(Number(b.dataset.n) === override ? undefined : Number(b.dataset.n)),
    ),
  );
  on(stage, "input", (e) => {
    if (e.target.hasAttribute("data-sb-a")) setOverride(undefined);
    else draw(override);
  });
  draw();
}
