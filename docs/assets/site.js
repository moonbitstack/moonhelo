// The whole site script: theme, language, API-style preference, the contents
// drawer, copy buttons and the "on this page" marker. No dependencies.

(() => {
  const root = document.documentElement;
  const store = preferences;
  const tr = (en, zh) => (root.lang === "zh" ? zh : en);
  document.addEventListener("dragstart", (e) => {
    if (e.target.closest("a, img, canvas, svg")) e.preventDefault();
  });
  document.addEventListener("keydown", (e) => {
    if (
      (e.ctrlKey || e.metaKey) &&
      e.key.toLowerCase() === "a" &&
      !e.target.closest("input, textarea, [contenteditable]")
    )
      e.preventDefault();
  });

  // ---------- language: a listbox this stylesheet draws ----------

  const languages = ["en", "zh"];
  const langMenu = document.querySelector("[data-lang-menu]");
  const langToggle = document.querySelector("[data-lang-toggle]");
  const langLabel = document.querySelector("[data-lang-current]");
  const langList = langMenu ? langMenu.querySelector(".lang__list") : null;
  const langOptions = langMenu ? [...langMenu.querySelectorAll("[data-lang-option]")] : [];
  let lang = store.get("lang", store.fallbackLang || "en");
  if (!languages.includes(lang)) lang = "en";

  const applyLang = (next) => {
    root.dataset.lang = next;
    root.lang = next;
    document.dispatchEvent(new Event("course-language"));
    if (langLabel) langLabel.textContent = next;
    for (const option of langOptions) {
      option.setAttribute("aria-selected", String(option.dataset.langOption === next));
    }
  };
  applyLang(lang);

  if (langMenu) {
    const isOpen = () => langToggle.getAttribute("aria-expanded") === "true";

    const setOpen = (open, focusFirst) => {
      langToggle.setAttribute("aria-expanded", String(open));
      langList.hidden = !open;
      if (!open) return;
      const chosen =
        langOptions.find((o) => o.getAttribute("aria-selected") === "true") || langOptions[0];
      if (focusFirst) chosen.focus();
    };

    const choose = (option) => {
      // Preserve the paragraph or experiment in view when translated text reflows.
      const readingLine = document.querySelector(".topbar").offsetHeight + 64;
      const anchor =
        scrollY > 0 &&
        [
          ...document.querySelectorAll(
            ".doc > section, .doc > section:not(.lab) > *, .cover > section, .contents > li",
          ),
        ].findLast((el) => el.getBoundingClientRect().top <= readingLine);
      const top = anchor && anchor.getBoundingClientRect().top;
      lang = option.dataset.langOption;
      store.set("lang", lang);
      applyLang(lang);
      setOpen(false);
      langToggle.focus({ preventScroll: true });
      if (anchor) window.scrollBy(0, anchor.getBoundingClientRect().top - top);
    };

    langToggle.addEventListener("click", (event) => {
      setOpen(!isOpen(), true);
    });

    langToggle.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setOpen(true, true);
      }
    });

    for (const option of langOptions) {
      option.addEventListener("click", () => choose(option));
      option.addEventListener("keydown", (event) => {
        const at = langOptions.indexOf(option);
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const step = event.key === "ArrowDown" ? 1 : -1;
          const next = (at + step + langOptions.length) % langOptions.length;
          langOptions[next].focus();
        } else if (event.key === "Home" || event.key === "End") {
          event.preventDefault();
          langOptions[event.key === "Home" ? 0 : langOptions.length - 1].focus();
        } else if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          choose(option);
        } else if (event.key === "Escape") {
          event.preventDefault();
          setOpen(false);
          langToggle.focus();
        } else if (event.key === "Tab") {
          setOpen(false);
        }
      });
    }

    document.addEventListener("click", (event) => {
      if (isOpen() && !langMenu.contains(event.target)) setOpen(false);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isOpen()) {
        setOpen(false);
        langToggle.focus();
      }
    });
  }

  // ---------- theme: 4-state (system / light / dark / scheduled) ----------

  const { browserTz } = preferences;
  let themeMode = preferences.mode;
  let themeTz = preferences.zone;
  const themeMenu = document.querySelector("[data-theme-menu]");
  const themeToggle = document.querySelector("[data-theme-toggle]");
  const themePop = themeMenu ? themeMenu.querySelector(".theme-pop") : null;
  const themeOpts = themeMenu ? [...themeMenu.querySelectorAll("[data-theme-option]")] : [];
  const themeTzInput = themeMenu ? themeMenu.querySelector("[data-theme-tz]") : null;

  const applyTheme = (mode, tz) => {
    preferences.theme(mode, tz);
    themeTzInput.closest("label").hidden = mode !== "scheduled";
    for (const opt of themeOpts) {
      opt.setAttribute("aria-checked", String(opt.dataset.themeOption === mode));
    }
    if (themeTzInput && themeTzInput.value !== tz) themeTzInput.value = tz;
  };
  applyTheme(themeMode, themeTz);
  setInterval(() => {
    if (themeMode === "scheduled") preferences.theme(themeMode, themeTz);
  }, 30000);

  if (themeMenu && themeToggle && themePop) {
    const isOpen = () => themeToggle.getAttribute("aria-expanded") === "true";
    const setOpen = (open) => {
      themeToggle.setAttribute("aria-expanded", String(open));
      themePop.hidden = !open;
    };
    themeToggle.addEventListener("click", (e) => {
      setOpen(!isOpen());
    });
    for (const opt of themeOpts) {
      opt.addEventListener("click", () => {
        themeMode = opt.dataset.themeOption;
        store.set("theme", themeMode);
        applyTheme(themeMode, themeTz);
      });
    }
    if (themeTzInput) {
      themeTzInput.addEventListener("input", () => themeTzInput.setCustomValidity(""));
      themeTzInput.addEventListener("change", () => {
        const next = themeTzInput.value.trim() || browserTz;
        try {
          new Intl.DateTimeFormat("en", { timeZone: next });
        } catch {
          themeTzInput.setCustomValidity(tr("Enter an IANA time zone", "请填写有效的 IANA 时区"));
          themeTzInput.reportValidity();
          return;
        }
        themeTz = next;
        store.set("tz", themeTz);
        applyTheme(themeMode, themeTz);
      });
    }
    document.addEventListener("click", (e) => {
      if (isOpen() && !themeMenu.contains(e.target)) setOpen(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isOpen()) {
        setOpen(false);
        themeToggle.focus();
      }
    });
  }

  // ---------- which chapters this reader has been through ----------

  const mark = document.querySelector("[data-read-count]");
  if (mark) {
    let read = [];
    try {
      read = JSON.parse(store.get("read", "[]"));
      if (!Array.isArray(read)) read = [];
    } catch {
      read = [];
    }
    const here = document.body.dataset.slug;
    const chapters = new Set(
      Array.from(document.querySelectorAll(".sidebar [data-slug]"), (item) => item.dataset.slug),
    );
    read = read.filter((slug) => chapters.has(slug));
    if (here && !read.includes(here)) read.push(here);
    store.set("read", JSON.stringify(read));

    for (const li of document.querySelectorAll(".sidebar li[data-slug]")) {
      if (read.includes(li.dataset.slug)) li.classList.add("done");
    }
    const total = Number(mark.dataset.total || 0) || 1;
    mark.textContent = `${Math.min(read.length, total)} / ${total}`;
    const bar = document.querySelector("[data-read-bar]");
    if (bar) bar.style.width = `${Math.min(100, (read.length / total) * 100)}%`;
  }

  // Each family has a separate session preference. Changing a view never resets a lab.
  const panel = document.getElementById("preferences");
  const trigger = document.querySelector("[data-styles]");
  const trackPicker = panel.querySelector("[data-pref-track]");
  const updateTrackNames = () => {
    trackPicker.setAttribute("aria-label", tr("Learning track", "学习方向"));
    panel.querySelector("[data-close]").setAttribute("aria-label", tr("Close", "关闭"));
    for (const option of trackPicker.options) option.textContent = option.dataset[root.lang];
  };
  const showTrack = () => {
    for (const section of panel.querySelectorAll("section[data-scope]")) {
      let matches = false;
      for (const link of section.querySelectorAll("[data-pref-link]")) {
        link.hidden = link.dataset.prefLink !== trackPicker.value;
        if (!link.hidden) matches = true;
      }
      section.hidden = !matches;
    }
    panel.querySelector(".pref-body").scrollTop = 0;
  };
  updateTrackNames();
  document.addEventListener("course-language", updateTrackNames);
  trackPicker.addEventListener("change", showTrack);
  showTrack();
  trigger.addEventListener("click", () => panel.showModal());
  panel.querySelector("[data-close]").addEventListener("click", () => panel.close());
  panel.addEventListener("click", (e) => {
    if (e.target.closest("a")) panel.close();
    if (e.target === panel) {
      const r = panel.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        panel.close();
    }
  });

  function applyChoice(area, preferred) {
    const buttons = [...area.querySelectorAll("button[data-style]")];
    const selected =
      buttons.find((b) => b.dataset.style === preferred) ||
      buttons.find((b) => b.dataset.style === area.dataset.default) ||
      buttons[0];
    const key = selected.dataset.style;
    const compare = area.querySelector("[data-compare]");
    const all = compare?.getAttribute("aria-pressed") === "true";
    area.dataset.current = key;
    for (const b of buttons) {
      const tab = b.getAttribute("role") === "tab";
      b.setAttribute(tab ? "aria-selected" : "aria-pressed", b === selected);
      if (tab) b.tabIndex = b === selected ? 0 : -1;
    }
    for (const hint of area.querySelectorAll("[data-hint]"))
      hint.hidden = hint.dataset.hint !== key;
    if (compare) {
      const panes = [...area.querySelectorAll(".pane")];
      const active = panes.find((p) => p.dataset.style === key);
      panes.forEach((p) => {
        p.hidden = !all && p !== active;
      });
      if (all) area.querySelector(".code-tools").after(active);
      area.classList.toggle("comparing", all);
    }
    const lines = selected.dataset.lines?.split(" ") || [];
    for (const line of area.querySelectorAll("[data-line]")) {
      line.classList.toggle("focus-line", lines.includes(line.dataset.line));
    }
    area.dispatchEvent(new Event("viewchange"));
  }

  const areas = [...document.querySelectorAll("[data-scope]")];
  for (const area of areas) {
    const scope = area.dataset.scope;
    const key = "style." + scope;
    applyChoice(area, store.get(key, ""));
    area.addEventListener("click", (e) => {
      const button = e.target.closest("button[data-style]");
      const compare = e.target.closest("[data-compare]");
      if (!button && !compare) return;
      const toolbar = area.querySelector(".code-tools");
      const top = (toolbar || area).getBoundingClientRect().top;
      if (compare) {
        compare.setAttribute("aria-pressed", compare.getAttribute("aria-pressed") !== "true");
        applyChoice(area, area.dataset.current);
      } else {
        const value = button.dataset.style;
        store.set(key, value);
        for (const other of areas) if (other.dataset.scope === scope) applyChoice(other, value);
      }
      // A pinned toolbar can be halfway down a previous, longer example.
      if (!panel.open) {
        const offset = area.getBoundingClientRect().top + (toolbar ? area.clientTop : 0) - top;
        if (Math.abs(offset) >= 1) window.scrollBy(0, offset);
      }
    });
  }

  for (const list of document.querySelectorAll('[role="tablist"]')) {
    list.addEventListener("keydown", (e) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      const tabs = [...list.querySelectorAll("button")];
      const offset = e.key === "ArrowRight" ? 1 : -1;
      const i =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? tabs.length - 1
            : (tabs.indexOf(e.target) + offset + tabs.length) % tabs.length;
      tabs[i].click();
      tabs[i].focus();
    });
  }

  // ---------- the page scrollbar hides its thumb while at the top ----------

  const atTop = () => root.classList.toggle("at-top", scrollY <= 4);
  addEventListener("scroll", atTop, { passive: true });
  atTop();

  // ---------- contents drawer ----------

  const menu = document.querySelector("[data-menu]");
  const sidebar = document.querySelector(".sidebar");
  if (menu && sidebar) {
    const toc = document.querySelector(".toc");
    if (toc) {
      const tocSmall = toc.cloneNode(true);
      tocSmall.className = "section-index";
      sidebar.prepend(tocSmall);
    }
    const narrow = matchMedia("(max-width: 880px)");
    const setOpen = (open) => {
      sidebar.inert = narrow.matches && !open;
      document.querySelector("#content").inert = open;
      document.body.dataset.menu = open ? "open" : "";
      menu.setAttribute("aria-expanded", String(open));
      if (open) {
        const current = sidebar.querySelector(".section-index .on") || sidebar.querySelector("a");
        current?.focus({ preventScroll: true });
        if (current) {
          const { top, bottom } = current.getBoundingClientRect();
          const bounds = sidebar.getBoundingClientRect();
          if (top < bounds.top || bottom > bounds.bottom)
            sidebar.scrollTop += top - bounds.top - sidebar.clientHeight / 3;
        }
      }
    };
    sidebar.addEventListener("click", (e) => {
      if (e.target.closest("a") && narrow.matches) setOpen(false);
    });
    narrow.addEventListener("change", () => setOpen(false));
    setOpen(false);
    const isOpen = () => document.body.dataset.menu === "open";
    menu.addEventListener("click", () => setOpen(!isOpen()));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isOpen()) {
        setOpen(false);
        menu.focus({ preventScroll: true });
      }
    });
    // A tap anywhere outside the drawer closes it, the dimmed page included.
    document.addEventListener("click", (e) => {
      // `menu.contains`, not a selector: the open drawer marks the body itself.
      if (isOpen() && !menu.contains(e.target) && !e.target.closest(".sidebar")) setOpen(false);
    });
  }

  // Preserve the active section through short headings and tall code samples.
  const links = [...document.querySelectorAll(".toc a")];
  if (links.length) {
    const sections = links.map((link) => document.getElementById(link.hash.slice(1)));
    const drawerLinks = [...document.querySelectorAll(".section-index a")];
    let active;
    const locate = () => {
      const atEnd = innerHeight + scrollY >= root.scrollHeight - 2;
      const index = atEnd
        ? links.length - 1
        : sections.findLastIndex((s) => s.getBoundingClientRect().top <= 110);
      if (index !== active) {
        for (const group of [links, drawerLinks]) {
          group[active]?.classList.remove("on");
          group[active]?.removeAttribute("aria-current");
          group[index]?.classList.add("on");
          group[index]?.setAttribute("aria-current", "location");
        }
        active = index;
      }
      const progress = Math.min(1, scrollY / Math.max(1, root.scrollHeight - innerHeight));
      root.style.setProperty("--read-progress", progress);
    };
    addEventListener("scroll", locate, { passive: true });
    new ResizeObserver(locate).observe(document.body);
    locate();
  }

  const wrapButtons = document.querySelectorAll("[data-wrap]");
  const wrapCode = (wrap) => {
    root.classList.toggle("wrap-code", wrap);
    for (const b of wrapButtons) b.setAttribute("aria-pressed", String(wrap));
  };
  wrapCode(store.get("wrap", matchMedia("(max-width: 680px)").matches ? "yes" : "no") === "yes");
  for (const btn of wrapButtons) {
    btn.addEventListener("click", () => {
      const top = btn.getBoundingClientRect().top;
      const next = btn.getAttribute("aria-pressed") !== "true";
      store.set("wrap", next ? "yes" : "no");
      wrapCode(next);
      window.scrollBy(0, btn.getBoundingClientRect().top - top);
    });
  }

  for (const btn of document.querySelectorAll("[data-copy]")) {
    const original = btn.innerHTML;
    let timer;
    btn.addEventListener("click", async () => {
      const pre = btn.closest(".pane, .term").querySelector("pre");
      const text = pre.querySelector('[data-lang="shell"]')
        ? pre.innerText
            .split("\n")
            .filter((line) => /^[$>] /.test(line))
            .map((line) => line.slice(2))
            .join("\n")
        : pre.innerText;
      try {
        await navigator.clipboard.writeText(text || pre.innerText);
        btn.dataset.copied = "";
        btn.textContent = tr("Copied", "已复制");
      } catch {
        getSelection().selectAllChildren(pre);
        btn.textContent = tr("Selected", "已选中");
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        delete btn.dataset.copied;
        btn.innerHTML = original;
      }, 1400);
    });
  }

  // A badge can sit at either edge of a narrow column.
  for (const badge of document.querySelectorAll("[data-pattern]")) {
    const tip = badge.querySelector(".pcard");
    const position = () => {
      badge.removeAttribute("data-closed");
      tip.style.left = "0";
      tip.style.top = "calc(100% + 6px)";
      const rect = tip.getBoundingClientRect();
      tip.style.left = Math.min(0, innerWidth - rect.right - 20) + "px";
      if (rect.bottom > innerHeight && rect.top - rect.height > 115)
        tip.style.top = "-" + (rect.height + 6) + "px";
    };
    badge.addEventListener("mouseenter", position);
    badge.addEventListener("focus", position);
    badge.addEventListener("click", position);
    badge.addEventListener("keydown", (e) => {
      if (e.key === "Escape") badge.dataset.closed = "";
    });
    addEventListener("resize", () => {
      if (tip.offsetWidth) position();
    });
  }

  const caption = document.querySelector("[data-caption]");
  if (caption) {
    const original = caption.innerHTML;
    for (const card of document.querySelectorAll("[data-track]")) {
      const plate = document.querySelector('[data-plate="' + card.dataset.track + '"]');
      const name = card.getAttribute("aria-label");
      const label = () => {
        const title = tr(
          name,
          card.querySelector(".index-line").firstChild.data + " · " + card.dataset.labelZh,
        );
        card.setAttribute("aria-label", title);
        plate.setAttribute("aria-label", card.querySelector("strong").innerText);
      };
      label();
      document.addEventListener("course-language", label);
      const show = (active) => {
        plate.classList.toggle("active", active);
        card.classList.toggle("active", active);
        caption.innerHTML = active ? card.querySelector("strong").innerHTML : original;
      };
      for (const item of [plate, card]) {
        item.addEventListener("mouseenter", () => show(true));
        item.addEventListener("mouseleave", () => show(false));
        item.addEventListener("focus", () => show(true));
        item.addEventListener("blur", () => show(false));
      }
    }
  }
})();
