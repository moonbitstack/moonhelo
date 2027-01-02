export function mount({ stage, bi, run, execute, find, on }) {
  stage.innerHTML = `
    <div class="lab-grid" data-view="states"></div>
    <div class="bus" data-view="bits"><code>0x04</code><div class="bits"></div></div>
    <div class="states">${["Idle", "Open", "Closed"].map((s) => "<span>" + s + "</span>").join(" → ")}</div>
    <div class="actions">
      <button data-event="1">${bi("Open", "打开")}</button>
      <button data-event="2">${bi("Close", "关闭")}</button>
      <button data-event="0">${bi("Clear", "清零")}</button>
      <button data-event="9">${bi("Write RO", "写只读位")}</button>
    </div><div class="history"></div>`;
  const states = ["Idle", "Open", "Closed"];
  let state = 0;
  const history = [];
  function send(event) {
    const before = states[state];
    const raw = run(state, event);
    state = Number(raw.match(/\((\d+)\)/)[1]);
    const events = [1, 2, 0, 9];
    const transitions = events.map((ev) => {
      const next = execute(state, ev).match(/state=(\w+)/)[1];
      return (
        "<tr><td>" +
        ev +
        "</td><td>" +
        states[state] +
        '</td><td class="' +
        (states[state] === next ? "" : "changed") +
        '">' +
        next +
        (ev === 9 ? " ×" : "") +
        "</td></tr>"
      );
    });
    find(".lab-grid").innerHTML =
      "<table><thead><tr><th>" +
      bi("Event", "事件") +
      "</th><th>" +
      bi("Now", "当前") +
      "</th><th>" +
      bi("Next", "下一状态") +
      "</th></tr></thead><tbody>" +
      transitions.join("") +
      "</tbody></table>";
    const bits = Number(raw.split("reg[0x04]=")[1].split(" ")[0]).toString(2).padStart(8, "0");
    find(".bits").innerHTML = [...bits]
      .map((v, i) => '<span data-bit="' + v + '"><small>b' + (7 - i) + "</small>" + v + "</span>")
      .join("");
    stage
      .querySelectorAll(".states span")
      .forEach((s, i) => s.classList.toggle("lit", state === i));
    if (event !== -1)
      history.unshift(
        before + "  →  " + (event === 9 ? "RO ×" : "ev " + event) + "  →  " + states[state],
      );
    find(".history").textContent = history.slice(0, 3).join("\n");
  }
  stage
    .querySelectorAll("[data-event]")
    .forEach((b) => on(b, "click", () => send(Number(b.dataset.event))));
  send(-1);
}
