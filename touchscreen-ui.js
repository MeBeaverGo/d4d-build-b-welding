// The touchscreen page's own behavior: tabs, readings, "Last update" time,
// status dot color, slider display, presets, the Past screen and preview scaling.
// touchscreen.js sends the Custom sliders and Back to live weather.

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
    if (name === "past" && document.querySelector('[data-screen="past"]').hidden) openPast();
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

  // ---------------------------------------------------------------------------
  // Past (SPEC.md, "Touchscreen layout": Past)
  // ---------------------------------------------------------------------------

  const SAVED_KEY = "weld-saved-weather"; // the same key sketch.js saves under
  const VARIABLES = ["temperature_2m", "wind_speed_10m", "cloud_cover", "relative_humidity_2m"];
  const SAVED_NAMES = { t: "temperature_2m", w: "wind_speed_10m", c: "cloud_cover", h: "relative_humidity_2m" };
  const DAY_MS = 24 * 60 * 60 * 1000;

  const dayButtons = document.querySelectorAll("button[data-day]");
  const hourSlider = document.getElementById("past-hour");
  const showing = document.getElementById("past-showing");

  let fetched = null; // Open-Meteo's hours, or null while it can't be reached
  let past = new Map(); // "2026-12-08" -> Map of hour -> the four values
  let chosenDate = null;
  let chosenHour = 0;

  // The date and hour in Madison.
  const madisonClock = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
  });
  function madison(time) {
    const part = Object.fromEntries(madisonClock.formatToParts(time).map((p) => [p.type, p.value]));
    return { date: `${part.year}-${part.month}-${part.day}`, hour: Number(part.hour) };
  }

  // The last 7 dates in Madison, oldest first, ending today.
  function lastDays() {
    const today = Date.parse(madison(Date.now()).date);
    return Array.from(dayButtons, (_, i) => new Date(today - (dayButtons.length - 1 - i) * DAY_MS).toISOString().slice(0, 10));
  }

  function dateText(date, options) {
    return new Date(date).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
  }

  function hourText(hour) {
    return `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;
  }

  function addHour(map, date, hour, values) {
    if (VARIABLES.some((name) => values[name] === undefined || values[name] === null)) return;
    if (!map.has(date)) map.set(date, new Map());
    map.get(date).set(hour, values);
  }

  // The hours the Display saved on this computer.
  function savedPast() {
    const map = new Map();
    try {
      for (const saved of JSON.parse(localStorage.getItem(SAVED_KEY)) || []) {
        const { date, hour } = madison(saved.time);
        addHour(map, date, hour, Object.fromEntries(Object.entries(SAVED_NAMES).map(([key, name]) => [name, saved[key]])));
      }
    } catch (error) {
      console.warn("Saved weather could not be read.", error);
    }
    return map;
  }

  // Latitude and longitude come from WEATHER_SETTINGS. weather.js is read as text,
  // not loaded, because loading it would make this page act as a second Display.
  async function place() {
    const response = await fetch("weather.js");
    if (!response.ok) throw new Error(`weather.js answered ${response.status}`);
    const source = await response.text();
    const setting = (name) => source.match(new RegExp(`\\b${name}:\\s*(-?[\\d.]+)`))[1];
    return { latitude: setting("latitude"), longitude: setting("longitude") };
  }

  async function fetchPast() {
    try {
      const query = new URLSearchParams({
        ...(await place()),
        hourly: VARIABLES.join(","),
        past_days: 6,
        forecast_days: 1,
        temperature_unit: "fahrenheit",
        wind_speed_unit: "mph",
        timezone: "America/Chicago",
      });
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`);
      if (!response.ok) throw new Error(`Open-Meteo answered ${response.status}`);
      const { hourly } = await response.json();
      const map = new Map();
      hourly.time.forEach((time, i) => {
        addHour(map, time.slice(0, 10), Number(time.slice(11, 13)),
          Object.fromEntries(VARIABLES.map((name) => [name, hourly[name][i]])));
      });
      fetched = map;
    } catch (error) {
      console.warn("Past weather could not be fetched. Using the hours the Display saved.", error);
      fetched = null;
    }
    past = fetched || savedPast();
    showPast();
  }

  // The hours that can be picked on a date. Today stops at the current hour.
  function hoursOn(date) {
    const now = madison(Date.now());
    return [...(past.get(date)?.keys() || [])].filter((hour) => date !== now.date || hour <= now.hour);
  }

  // The pickable hour closest to the one asked for.
  function nearestHour(date, wanted) {
    return hoursOn(date).reduce((best, hour) => (Math.abs(hour - wanted) < Math.abs(best - wanted) ? hour : best), Infinity);
  }

  function showPast() {
    const days = lastDays();
    dayButtons.forEach((button, i) => {
      const date = days[i];
      const [weekday, day] = button.children;
      button.dataset.day = date;
      weekday.textContent = i === days.length - 1 ? "Today" : dateText(date, { weekday: "short" });
      day.textContent = dateText(date, { month: "short", day: "numeric" });
      button.disabled = hoursOn(date).length === 0;
      button.setAttribute("aria-pressed", String(date === chosenDate && !button.disabled));
    });

    const available = chosenDate !== null && hoursOn(chosenDate).length > 0;
    if (available) chosenHour = nearestHour(chosenDate, chosenHour);
    hourSlider.disabled = !available;
    hourSlider.value = chosenHour;
    hourSlider.parentElement.querySelector("[data-fill]").style.width = `${(chosenHour / hourSlider.max) * 100}%`;
    showing.textContent = available
      ? `${dateText(chosenDate, { weekday: "long" })}, ${dateText(chosenDate, { month: "short", day: "numeric" })} at ${hourText(chosenHour)}`
      : "";
    hourSlider.setAttribute("aria-valuetext", showing.textContent);
  }

  // Opening the tab selects today and the current hour, and sends nothing.
  // Offline with nothing saved today, the latest day that has hours is selected.
  function openPast() {
    if (!fetched) past = savedPast();
    chosenDate = lastDays().findLast((date) => hoursOn(date).length > 0) || null;
    chosenHour = madison(Date.now()).hour;
    showPast();
  }

  // A visitor's choice sets all four inputs as one change.
  function choose(date, hour) {
    chosenDate = date;
    chosenHour = hour;
    showPast();
    const values = past.get(date)?.get(chosenHour);
    if (!values) return;
    Channel.send("weather-override", { values });
    clearPreset();
    inUse = { ...inUse, ...values };
    showSliders();
  }

  dayButtons.forEach((button) => {
    button.addEventListener("click", () => choose(button.dataset.day, chosenHour));
  });
  hourSlider.addEventListener("input", () => choose(chosenDate, Number(hourSlider.value)));

  fetchPast();
  setInterval(fetchPast, 60 * 60 * 1000);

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
