// A guide owns only its stage. The rest of the course works without the engine.
const bi = (en, zh) =>
  '<span data-lang="en">' + en + '</span><span data-lang="zh">' + zh + "</span>";
const range = (key, label, min, max, value) =>
  `<label class="slider">${label}<output>${value}</output>
     <input data-sb-${key} type="range" min="${min}" max="${max}" value="${value}"></label>`;

async function attach(box) {
  const stage = box.querySelector("[data-stage]");
  const out = box.querySelector("[data-sb-out]");
  const reset = box.querySelector("[data-reset]");
  reset.disabled = true;
  try {
    const [engine, plugin] = await Promise.all([
      box.dataset.export ? import("../engine/tracks.js") : null,
      import("./" + box.dataset.plugin),
    ]);
    const execute = engine ? engine[box.dataset.export] : null;
    const run = (...args) => (out.textContent = execute ? execute(...args) : args[0]);
    const find = (selector) => stage.querySelector(selector);
    const value = (key) => find("[data-sb-" + key + "]").valueAsNumber;
    let controller;
    function mount() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      const on = (el, type, handler) => el.addEventListener(type, handler, { signal });
      stage.replaceChildren();
      on(stage, "input", (e) => {
        const label = e.target.closest(".slider");
        if (label) label.querySelector("output").value = e.target.value;
      });
      const chooser = box.querySelector("[data-scope]");
      const view = () => chooser?.dataset.current;
      const refresh = plugin.mount({
        stage,
        find,
        value,
        bi,
        range,
        run,
        execute,
        view,
        on,
        signal,
      });
      const show = () => {
        for (const node of stage.querySelectorAll("[data-view]"))
          node.hidden = node.dataset.view !== view();
      };
      show();
      if (chooser)
        on(chooser, "viewchange", () => {
          show();
          refresh?.();
        });
    }
    mount();
    reset.disabled = false;
    reset.addEventListener("click", mount);
  } catch (error) {
    out.innerHTML = bi(
      "Lab unavailable. The lesson continues below.",
      "实验暂不可用，可继续阅读下方教程。",
    );
    console.error(error);
  }
}

document.querySelectorAll("[data-sandbox]").forEach(attach);
