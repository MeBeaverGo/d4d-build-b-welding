// The touchscreen page's own behavior: tabs, readings, "Last update" time,
// status dot color, slider display and preview scaling. touchscreen.js does the sending.

(() => {
  // The "Touchscreen, Presets" row of the mapping table in SPEC.md.
  const PRESETS = {
    hot: { temperature_2m: 92, wind_speed_10m: 4, cloud_cover: 10, relative_humidity_2m: 40 },
    windy: { temperature_2m: 58, wind_speed_10m: 30, cloud_cover: 30, relative_humidity_2m: 45 },
    overcast: { temperature_2m: 38, wind_speed_10m: 8, cloud_cover: 100, relative_humidity_2m: 70 },
    humid: { temperature_2m: 72, wind_speed_10m: 3, cloud_cover: 40, relative_humidity_2m: 95 },
  };

  const page = document.getElementById("touchscreen");
  const tabs = document.querySelectorAll("button[data-tab]");
  const screens = document.querySelectorAll("[data-screen]");
  const readings = document.querySelectorAll("[data-reading]");
  const lastUpdate = document.getElementById("last-update");
  const dot = document.getElementById("status-dot");
  const backToLive = document.getElementById("back-to-live");
  const sliders = document.querySelectorAll("input[data-variable]");
  const presets = document.querySelectorAll('button[data-control="preset"]');

  // Preview only: fit the 1920 x 1080 page in the window, keeping its proportions.
  function fit() {
    page.style.scale = Math.min(window.innerWidth / page.offsetWidth, window.innerHeight / page.offsetHeight);
  }
  window.addEventListener("resize", fit);
  fit();

  function show(name) {
    tabs.forEach((tab) => tab.setAttribute("aria-pressed", String(tab.dataset.tab === name)));
    screens.forEach((screen) => { screen.hidden = screen.dataset.screen !== name; });
    backToLive.hidden = name === "live";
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

  // The value above a slider ("84°F", "18 mph", "10%") and the fill up to its thumb.
  function drawSlider(input, value) {
    const unit = input.dataset.unit === "mph" ? " mph" : input.dataset.unit;
    document.querySelector(`output[for="${input.id}"]`).textContent = `${Math.round(value)}${unit}`;
    const share = (input.value - input.min) / (input.max - input.min);
    input.parentElement.querySelector("[data-fill]").style.width = `${share * 100}%`;
  }

  // Puts every slider on the weather in use, except one a visitor is holding.
  let inUse = {};
  function showSliders() {
    sliders.forEach((input) => {
      if (document.activeElement === input) return;
      const value = inUse[input.dataset.variable] ?? input.value;
      input.value = value;
      drawSlider(input, value);
    });
  }

  // touchscreen.js listens first, so these run after it has written its own output text.
  sliders.forEach((input) => {
    input.addEventListener("input", () => drawSlider(input, input.value));
    // Let go of a slider after a touch, so it can follow the weather again.
    input.addEventListener("pointerup", () => input.blur());
    drawSlider(input, input.value);
  });

  // A preset card sets all four inputs as one visitor change.
  // touchscreen.js marks the tapped card as pressed.
  presets.forEach((card) => {
    card.addEventListener("click", () => {
      const values = PRESETS[card.dataset.value];
      Channel.send("weather-override", { values });
      inUse = { ...inUse, ...values };
      showSliders();
    });
  });

  function clearPreset() {
    presets.forEach((card) => card.setAttribute("aria-pressed", "false"));
  }
  sliders.forEach((input) => input.addEventListener("input", clearPreset));

  // The Display says what it is using, saved weather included. That wins over
  // weather-state, which carries only live and visitor values.
  let heardDisplayWeather = false;
  Channel.on("display-weather", (msg) => {
    heardDisplayWeather = true;
    inUse = msg.values;
    showReadings(inUse);
    showSliders();
  });

  Channel.on("weather-state", (msg) => {
    if (!heardDisplayWeather) {
      inUse = msg.values;
      showReadings(inUse);
    }
    showSliders();
    lastUpdate.textContent = msg.updatedAt ? `Last update ${madisonTime(msg.updatedAt)}` : "";

    const visitor = msg.mode === "override";
    if (!visitor) clearPreset(); // the Display is back on its own weather
    dot.classList.toggle("bg-primary", visitor);
    dot.classList.toggle("bg-accent", !visitor);
  });
})();
