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

  // ---------------------------------------------------------------------------
  // Tab bar (SPEC.md, "Tab bar behavior"): one pill that slides and drags
  // ---------------------------------------------------------------------------

  const SLIDE_MS = 250;
  const DRAG_PX = 10; // less movement than this is a tap

  const bar = document.getElementById("tab-bar");
  const pill = document.getElementById("tab-pill");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let sliding = null; // the running slide animation
  let drag = null; // the press on the pill: { id, startX, startPill, moved }
  let justDragged = false;

  // Positions are in the page's own 1920 px layout, whatever size the preview is.
  const previewScale = () => bar.getBoundingClientRect().width / bar.offsetWidth;
  const tabX = (i) => tabs[i].offsetLeft - tabs[0].offsetLeft;
  const pillX = () => (pill.getBoundingClientRect().left - tabs[0].getBoundingClientRect().left) / previewScale();
  const movePill = (x) => { pill.style.translate = `${x}px`; };

  // The tab under the pill's center.
  function tabUnder(x) {
    return [...tabs.keys()].reduce((best, i) => (Math.abs(tabX(i) - x) < Math.abs(tabX(best) - x) ? i : best), 0);
  }

  // The label under the pill takes the selected style.
  function light(x) {
    const under = tabUnder(x);
    tabs.forEach((tab, i) => tab.toggleAttribute("data-lit", i === under));
  }

  function stopSlide() {
    if (!sliding) return;
    const x = pillX();
    sliding.cancel();
    sliding = null;
    movePill(x);
  }

  // Slides the pill to a tab, then opens that screen.
  function goTo(name) {
    stopSlide();
    const from = pillX();
    const to = tabX([...tabs].findIndex((tab) => tab.dataset.tab === name));
    movePill(to);
    if (reducedMotion.matches || Math.abs(to - from) < 1) {
      light(to);
      show(name);
      return;
    }
    const animation = pill.animate([{ translate: `${from}px` }, { translate: `${to}px` }], { duration: SLIDE_MS, easing: "ease-out" });
    sliding = animation;
    const follow = () => {
      if (sliding !== animation) return;
      light(pillX());
      requestAnimationFrame(follow);
    };
    follow();
    animation.finished.then(() => {
      if (sliding !== animation) return;
      sliding = null;
      light(to);
      show(name);
    }, () => {}); // cancelled by a newer move
  }

  bar.addEventListener("pointerdown", (event) => {
    justDragged = false;
    const box = pill.getBoundingClientRect();
    if (drag || event.button !== 0 || event.clientX < box.left || event.clientX > box.right) return;
    drag = { id: event.pointerId, startX: event.clientX, startPill: pillX(), moved: false };
    pill.setAttribute("data-pressed", "");
    // Captured by the pressed button, so a tap still reaches it as a click.
    event.target.setPointerCapture(event.pointerId);
  });

  bar.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.id) return;
    const distance = (event.clientX - drag.startX) / previewScale();
    if (!drag.moved) {
      if (Math.abs(distance) < DRAG_PX) return;
      drag.moved = true;
      stopSlide();
    }
    const x = Math.min(tabX(tabs.length - 1), Math.max(0, drag.startPill + distance));
    movePill(x);
    light(x);
  });

  function endDrag(event) {
    if (event.pointerId !== drag?.id) return;
    const { moved } = drag;
    drag = null;
    pill.removeAttribute("data-pressed");
    if (!moved) return; // a tap: the click handler takes it
    justDragged = true;
    goTo(tabs[tabUnder(pillX())].dataset.tab);
  }
  bar.addEventListener("pointerup", endDrag);
  bar.addEventListener("pointercancel", endDrag);

  tabs.forEach((tab) => tab.addEventListener("click", (event) => {
    // The click that ends a drag is not a tap. Keyboard clicks have no detail.
    if (justDragged && event.detail !== 0) return;
    goTo(tab.dataset.tab);
  }));
  document.querySelectorAll("[data-open]").forEach((button) => {
    button.addEventListener("click", () => goTo(button.dataset.open));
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

  // ---------------------------------------------------------------------------
  // Returning to Live (SPEC.md): when the visitor's turn ends, or they walk away
  // ---------------------------------------------------------------------------

  const IDLE_MS = 3 * 60 * 1000; // after the last touch, if the weather wasn't changed
  const fingers = new Set(); // pointers now on the screen
  let idleTimer = null;
  let waitingToReturn = false;
  let displayMode = null;

  // Never moves while a finger is on the screen: it waits for the lift.
  function returnToLive() {
    waitingToReturn = fingers.size > 0;
    if (waitingToReturn) return;
    if (!sliding && tabs[0].getAttribute("aria-pressed") === "true") return;
    goTo("live");
  }

  function restartIdleCount() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (displayMode !== "override") returnToLive(); // an override ends on its own count
    }, IDLE_MS);
  }

  // Capture phase: these run before the buttons' own handlers, so a visitor's tap still wins.
  window.addEventListener("pointerdown", (event) => {
    fingers.add(event.pointerId);
    clearTimeout(idleTimer);
  }, true);
  function lift(event) {
    if (!fingers.delete(event.pointerId) || fingers.size) return;
    restartIdleCount();
    if (waitingToReturn) returnToLive();
  }
  window.addEventListener("pointerup", lift, true);
  window.addEventListener("pointercancel", lift, true);
  window.addEventListener("keydown", restartIdleCount, true);

  // Also when nothing had been changed, so the Display reports no change.
  backToLive.addEventListener("click", returnToLive);

  // ---------------------------------------------------------------------------
  // Kiosk behavior (SPEC.md). The rest is the "kiosk" rule in app.css.
  // ---------------------------------------------------------------------------

  // Safari shows the pressed look on touch only when something listens for touches.
  document.addEventListener("touchstart", () => {}, { passive: true });

  const block = (event) => event.preventDefault();
  document.addEventListener("contextmenu", block); // long press and right click
  document.addEventListener("dragstart", block); // images and links
  document.addEventListener("gesturestart", block); // pinch in Safari
  // Pinch on a trackpad arrives as a wheel with Ctrl held.
  document.addEventListener("wheel", (event) => { if (event.ctrlKey) event.preventDefault(); }, { passive: false });

  // What a screen reader says after the number (SPEC.md, "Screen readers").
  const SPOKEN = {
    temperature_2m: "degrees Fahrenheit",
    wind_speed_10m: "miles per hour",
    cloud_cover: "percent cloud cover",
    relative_humidity_2m: "percent humidity",
  };

  // The value above a slider ("84°F", "18 mph", "10%"), the same value in words,
  // and the fill up to its thumb.
  function drawSlider(input, value) {
    const unit = input.dataset.unit === "mph" ? " mph" : input.dataset.unit;
    document.querySelector(`output[for="${input.id}"]`).textContent = `${Math.round(value)}${unit}`;
    input.setAttribute("aria-valuetext", `${Math.round(value)} ${SPOKEN[input.dataset.variable]}`);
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
    hourSlider.setAttribute("aria-valuetext", hourText(chosenHour));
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
    // "Back to live weather" or the 3-minute timeout. Offline, the Display reports "offline".
    if (displayMode === "override" && !visitor) returnToLive();
    if (visitor) waitingToReturn = false;
    displayMode = msg.mode;
    if (!visitor) clearPreset(); // the Display is back on its own weather
    dot.classList.toggle("bg-primary", visitor);
    dot.classList.toggle("bg-accent", !visitor);
  });
})();
