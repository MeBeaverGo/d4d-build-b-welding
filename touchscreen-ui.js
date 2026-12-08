// The touchscreen page's own behavior: tabs, readings, "Last update" time,
// status dot color and preview scaling. touchscreen.js does the sending.

(() => {
  const page = document.getElementById("touchscreen");
  const tabs = document.querySelectorAll("button[data-tab]");
  const screens = document.querySelectorAll("[data-screen]");
  const readings = document.querySelectorAll("[data-reading]");
  const lastUpdate = document.getElementById("last-update");
  const dot = document.getElementById("status-dot");

  // Preview only: fit the 1920 x 1080 page in the window, keeping its proportions.
  function fit() {
    page.style.scale = Math.min(window.innerWidth / page.offsetWidth, window.innerHeight / page.offsetHeight);
  }
  window.addEventListener("resize", fit);
  fit();

  function show(name) {
    tabs.forEach((tab) => tab.setAttribute("aria-pressed", String(tab.dataset.tab === name)));
    screens.forEach((screen) => { screen.hidden = screen.dataset.screen !== name; });
  }
  tabs.forEach((tab) => tab.addEventListener("click", () => show(tab.dataset.tab)));
  document.querySelectorAll("[data-open]").forEach((button) => {
    button.addEventListener("click", () => show(button.dataset.open));
  });

  // Open-Meteo reports its time in GMT without saying so. Show it as Madison time.
  function madisonTime(updatedAt) {
    return new Date(`${updatedAt}Z`).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "America/Chicago",
    });
  }

  function showReadings(values) {
    readings.forEach((reading) => {
      const value = values[reading.dataset.reading];
      const known = value !== undefined && value !== null;
      reading.textContent = known ? `${Math.round(value)}${reading.dataset.suffix}` : "";
    });
  }

  // The Display says what it is using, saved weather included. That wins over
  // weather-state, which carries only live and visitor values.
  let heardDisplayWeather = false;
  Channel.on("display-weather", (msg) => {
    heardDisplayWeather = true;
    showReadings(msg.values);
  });

  Channel.on("weather-state", (msg) => {
    if (!heardDisplayWeather) showReadings(msg.values);
    lastUpdate.textContent = msg.updatedAt ? `Last update ${madisonTime(msg.updatedAt)}` : "";

    const visitor = msg.mode === "override";
    dot.classList.toggle("bg-primary", visitor);
    dot.classList.toggle("bg-accent", !visitor);
  });
})();
