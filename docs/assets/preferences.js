// Run before CSS so navigation never paints the previous language or palette.
const preferences = (() => {
  const root = document.documentElement;
  const get = (key, fallback) => {
    try {
      return sessionStorage.getItem("moonhelo." + key) || fallback;
    } catch {
      return fallback;
    }
  };
  const set = (key, value) => {
    try {
      sessionStorage.setItem("moonhelo." + key, value);
    } catch {}
  };
  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const modes = ["system", "light", "dark", "scheduled"];
  const mode = modes.includes(get("theme")) ? get("theme") : "system";
  const theme = (choice, zone) => {
    let color = choice;
    if (choice === "scheduled") {
      const hour = Number(
        new Intl.DateTimeFormat("en", {
          timeZone: zone,
          hour: "2-digit",
          hourCycle: "h23",
        }).format(new Date()),
      );
      color = hour >= 7 && hour < 19 ? "light" : "dark";
    }
    root.dataset.themeMode = choice;
    if (color === "system") delete root.dataset.theme;
    else root.dataset.theme = color;
  };
  const fallbackLang =
    typeof navigator !== "undefined" && /^zh\b/i.test(navigator.language || "") ? "zh" : "en";
  root.lang = root.dataset.lang = get("lang", fallbackLang) === "zh" ? "zh" : "en";
  let zone = get("tz", browserTz);
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
  } catch {
    zone = browserTz;
  }
  theme(mode, zone);
  return { get, set, theme, mode, zone, browserTz, fallbackLang };
})();
