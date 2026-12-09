# Build B specification: Welding

Write this so someone who has never seen your Figma file could build the Display from it.

## Overview

A stainless steel plate with one weld running down it. Live Madison weather changes the weld the way it would change a real one: heat colors it, wind spreads its beads, clouds dirty the plate, and humidity adds pinholes. On the ideal day the weld is perfect, and as the weather shifts through the day, the whole weld slowly changes with it.

Display: Ultra HD, portrait, 2160 x 3840. Figma project file: [view link](https://www.figma.com/design/Coo7GNKrjk7q4fT5Fafqd4/d4d-build-b_Welding_Stephen-DeLeon)

## Inputs

| Input | Open-Meteo variable | Unit | Range you design for | How often it updates |
|---|---|---|---|---|
| Temperature | `temperature_2m` | °F (`temperature_unit=fahrenheit`) | 30 to 100 | Every 15 minutes |
| Wind speed | `wind_speed_10m` | mph (`wind_speed_unit=mph`) | 0 to 55 | Every 15 minutes |
| Cloud cover | `cloud_cover` | % | 0 to 100 | Every 15 minutes |
| Humidity | `relative_humidity_2m` | % | 0 to 100 | Every 15 minutes |

All four are for Madison. The Past screen uses the same four variables, hour by hour, for the last 7 days. When live weather can't load, saved weather takes over (see "When live weather can't load").

Weather data comes from Open-Meteo. Credit line: "Weather data by Open-Meteo.com · CC BY 4.0", linked to https://open-meteo.com/, shown on the Display, in the caption band at the bottom, at all times.

## Mapping table

One row per behavior. Every row needs a numeric range in and a numeric range out.

| Input | Range in | What changes | Range out | Over a whole day |
|---|---|---|---|---|
| Temperature | 70 to 100°F | Heat-tint color of the weld | Light straw at 70 to dull black at 100, passing through bronze, rose, violet, blue, and gray in even steps. Held at dull black above 100 | The whole weld slowly changes color as the day warms or cools |
| Temperature | 30 to 70°F | Heat-tint color of the weld | Plain silver (no tint) at 30 to light straw at 70, linear. Held at plain silver below 30 | The whole weld slowly changes color |
| Temperature | 30 to 100°F | Heat tint spreading into the plate beside the weld | 0.4% of the frame width on each side at 30, 2% at 70, 20% at 100, linear on each side of 70. Held past both ends | The tint band widens on hot afternoons and shrinks on cold mornings |
| Temperature | 30 to 70°F | Cold weld shape | Full cold weld at 30: bead 12% of the frame width, taller, lumpy, with a shadow on its right side. Smooth, even bead 18% wide at 70. Linear. Held below 30 | The whole weld slowly changes shape |
| Temperature | 70 to 100°F | Hot weld shape | Bead 18% of the frame width at 70 to 25% at 100, and flatter. Shine starts fading at 86 and is almost gone at 100. A burnt crust appears at 92 and is full at 100. Held above 100 | The whole weld slowly changes shape |
| Wind speed | 0 to 55 mph | Space between weld beads | 3% of the frame width, evenly stacked, from 0 to 5. Above 5 the beads spread apart and become unevenly spaced, reaching 9% at 55, linear. Held above 55 | More wind means larger spacing |
| Wind speed | 5 to 55 mph | Pinholes | None at 5 or less to the full pinhole amount at 55. Slow start: a breeze adds only a few, and they pile up near 55. Held above 55 | Pinholes form across the whole weld |
| Cloud cover | 0 to 10% | Plate shine | 15% shinier at 0 to normal at 10, linear | The plate's shine changes slightly |
| Cloud cover | 10 to 100% | Mill scale on the plate | None at 10 to full plate coverage at 100. Slow start, faster through the middle, settles at 100 | Mill scale spreads across the plate behind the weld |
| Cloud cover | 10 to 100% | Spatter | None at 10 to the most spatter at 100, building steadily. Droplets cluster near and on the weld | Spatter lands around the weld |
| Cloud cover | 10 to 100% | Brushed lines and shine on the plate | Full at 10 to 35% brushed lines and 30% shine at 100, linear | The plate slowly dulls as clouds build |
| Humidity | 0 to 100% | Pinholes | None at 0, about 14% of the full amount at 50, full amount at 100. Shares pinholes with wind, so a windy, humid day never goes past the full amount | Pinholes form across the whole weld |
| All inputs | Any change | How fast the weld follows a change | Starts moving at once and settles within 2 seconds | The whole weld eases into each new reading. Nothing jumps |
| Touchscreen | 0 to 180 seconds since the last touch | Who drives the weld | The visitor's settings until 180 seconds, then live weather | With nobody at the screen, the weld follows live weather |
| Touchscreen, Past | 7 days, 24 hours each | Weather driving the weld | The recorded weather for the chosen day and hour sets all four inputs | A visitor can replay any hour of the last week |
| Touchscreen, Presets | 4 presets | Weather driving the weld | Hot: 92°F, 4 mph, 10%, 40%. Windy: 58°F, 30 mph, 30%, 45%. Overcast: 38°F, 8 mph, 100%, 70%. Humid: 72°F, 3 mph, 40%, 95% | A visitor can jump to a saved look |

Ideal day: 70°F, wind 0 to 5 mph, 10% cloud, 0% humidity. Every row above starts from this look.

Exact math for every row is in `reference/weld-shader-reference.js`: the Figma shader fill "Weld bead — weather" (version 707a691f), which draws the reference frames in `design/`. Where a row describes a change in words, use the numbers in that file.

Hero effect: Current weather. Whenever nobody is at the touchscreen, the whole weld shows Madison's live weather. Its rows are every Temperature, Wind speed, Cloud cover, and Humidity row above, plus the first Touchscreen row.

## Caption band

A band across the bottom of the Display, over the artwork, at all times. Sizes are for the 2160 × 3840 Display (Figma Weld artwork component × 6.585).

| Part | Value |
|---|---|
| Band | Full width, 421 px tall, bottom edge. `--color-background` at 70% opacity |
| Readings line | The four values driving the weld, e.g. "70°F · Wind 3 mph · Cloud 10% · Humidity 0%". Barlow Medium, 86 px, `--color-display-caption`. 105 px from the left, 79 px from the band top |
| Credit line | "Weather data by Open-Meteo.com · CC BY 4.0", linked to https://open-meteo.com/. Barlow Regular, 66 px, `--color-display-credit`. 105 px from the left, 237 px from the band top |

Barlow loads from Google Fonts (SIL Open Font License 1.1).

## When live weather can't load

While the Display shows live weather, it saves the live reading once an hour in the browser's
storage on the Display computer, keeping the most recent 7 days (168 hours). Visitor settings
from the touchscreen are never saved. An hour is not saved while the computer reports no network, or when its four values
exactly match the last saved hour (a stale reading).

Until live weather loads, and whenever it can't load, the Display plays saved weather: the hour
that matches the current weekday and hour. It uses the most recent saved week. Any hour missing
from it uses the nearest saved hour. If fewer than 24 hours are saved, it uses the bundled week
in `data/weather-snapshot.json` (hourly Madison weather, Oct 4–10, 2026) instead.
A visitor's touchscreen settings still take over as usual.

When the Display switches to saved weather, a small label appears before the readings in the
caption band: "Saved weather · [first day]–[last day]" of the week in use (for example
"Saved weather · Dec 1–7" or "Saved weather · Oct 4–10"). It fades in over 1 second, stays
5 seconds, then fades out over 1 second. Same type and color as the readings line.
No other change on screen.

## Tokens

| Figma variable | CSS token in app.css | Value |
|---|---|---|
| display/ground | `--color-display-ground` | #5e5d5b |
| display/ground-sheen | `--color-display-ground-sheen` | #7c7b79 |
| display/ink | `--color-display-ink` | #cecdca |
| display/accent | `--color-display-accent` | #f1cd9c |
| display/caption | `--color-display-caption` | #f0f0ed |
| display/credit | `--color-display-credit` | #e3e3e0 |
| display/heat/1 | `--color-display-heat-1` | #cecdca |
| display/heat/2 | `--color-display-heat-2` | #c59f69 |
| display/heat/3 | `--color-display-heat-3` | #aa683b |
| display/heat/4 | `--color-display-heat-4` | #b55d63 |
| display/heat/5 | `--color-display-heat-5` | #a0489f |
| display/heat/6 | `--color-display-heat-6` | #315098 |
| stainless/600 (heat gray, past blue) | `--color-stainless-600` | #7c7b79 |
| stainless/800 (heat dull black, past gray) | `--color-stainless-800` | #41413f |
| stainless/300 | `--color-stainless-300` | #cecdca |
| heat-straw/500 | `--color-heat-straw-500` | #c59f69 |
| heat-bronze/500 | `--color-heat-bronze-500` | #c6865d |
| heat-violet/500 | `--color-heat-violet-500` | #bf6bbd |
| heat-blue/500 | `--color-heat-blue-500` | #7491d0 |
| background | `--color-background` | #272625 |
| foreground | `--color-foreground` | #f0f0ed |
| card | `--color-card` | #41413f |
| secondary | `--color-secondary` | #41413f |
| input | `--color-input` | #5e5d5b |
| muted-foreground | `--color-muted-foreground` | #e3e3e0 |
| primary | `--color-primary` | #dcb783 |
| primary-foreground | `--color-primary-foreground` | #272625 |
| accent | `--color-accent` | #b4cbfc |
| accent-foreground | `--color-accent-foreground` | #272625 |
| ring | `--color-ring` | #b4cbfc |
| radius-xs | `--radius-xs` | 2px |
| radius-sm | `--radius-sm` | 6px |
| radius-md | `--radius-md` | 8px |
| radius-lg | `--radius-lg` | 10px |
| radius-xl | `--radius-xl` | 14px |
| family/sans | `--font-sans` | Barlow |
| family/numeric | `--font-numeric` | Barlow Semi Condensed |

The display tokens, `--color-stainless-600`, and `--color-stainless-800` draw the Display. The stainless and heat 500 and 300 tokens color the heat swatches on the preset cards. The rest style the touchscreen.

## Touchscreen

**How long an override lasts:** a visitor's weather stays on the Display for 3 minutes (180 seconds, `overrideMinutes: 3` in weather.js) after their last touch. Every new change restarts the count. Then the Display returns to live weather on its own. "Back to live weather" returns it at once.

| Screen | Control | Message it sends | Mapping row it drives |
|---|---|---|---|
| All screens | Tab bar: Live, Custom, Past, Presets | None. Switches the screen on the touchscreen only | None |
| Live | "Take the controls" button | None. Opens Custom | Touchscreen row (switches to Custom) |
| Custom | Temperature slider, 30 to 100°F, step 1 | `weather-override` `{ values: { temperature_2m } }` on every move | Temperature rows |
| Custom | Wind speed slider, 0 to 55 mph, step 1 | `weather-override` `{ values: { wind_speed_10m } }` | Wind speed rows |
| Custom | Cloud cover slider, 0 to 100%, step 1 | `weather-override` `{ values: { cloud_cover } }` | Cloud cover rows |
| Custom | Humidity slider, 0 to 100%, step 1 | `weather-override` `{ values: { relative_humidity_2m } }` | Humidity row |
| Past | Day buttons, the last 7 days ending today | `weather-override` with all four values for that day at the selected hour | Touchscreen, Past row |
| Past | Hour slider, 12 AM to 11 PM (today stops at the current hour) | `weather-override` with all four values for the selected day at that hour | Touchscreen, Past row |
| Presets | Hot, Windy, Overcast, and Humid cards | `weather-override` with the preset's four values (Mapping table), and `control` `{ name: "preset", value: "hot" / "windy" / "overcast" / "humid" }` | Touchscreen, Presets row |
| Custom, Past, Presets | "Back to live weather" button | `weather-live` | Touchscreen row (returns to live weather) |
| All screens | Status line with a 3:00 countdown while a visitor has the controls | Sends `hello` when the page opens. Listens for `weather-state` `{ mode, values, overrideEndsAt, updatedAt }` from the Display | Touchscreen row |
| All screens | Readings | Listens for `display-weather` `{ values }`, the four values the Display is using (live, visitor, or saved), sent by sketch.js on every change and in reply to `hello`, `weather-override` and `weather-live`. Falls back to `weather-state` values | None (shows the weather) |

All messages travel on the shared channel in channel.js (`Channel.send` / `Channel.on`). The four value names are the Open-Meteo names from the Inputs section.

Controls sit in the lower two-thirds of the screen. Touch targets are at least 64 px, with no hover states and no typing.

### How touchscreen controls reach the Display

Every control that changes the weather sends a weather override, the same message the Custom sliders send through touchscreen.js: Presets send all four values of the chosen preset, and Past sends all four recorded values for the chosen day and hour. The Display reads them with Weather.get(), like live weather.

This is a deliberate choice instead of a separate `Channel.on("control", ...)` handler in sketch.js. Presets and Past are weather, not a separate visual setting, so sending them as weather means one path for every change: the Display eases to them the same way, the caption shows them, the status line and 3:00 countdown start, Back to live weather clears them, and the 3-minute return applies, all from the shared course files with no second set of rules in sketch.js. Preset cards still use `data-control="preset"` so touchscreen.js marks the pressed card.

### Touchscreen layout

From the Figma Touchscreen v3 screens and components. The page is 1920 × 1080 (landscape). All sizes in px. Colors are app.css tokens. Type is `--font-sans` (Barlow) unless marked numeric (`--font-numeric`, Barlow Semi Condensed). Screen images: `design/touchscreen-*.png`.

**Every screen**
| Part | Value |
|---|---|
| Page | `--color-background`, 64 margin left and right |
| Title | "Weld Weather", top 48. Barlow SemiBold 44, `--color-foreground` |
| Status line | Right-aligned, top 56: a 20 dot, 16 gap, then the status text, Barlow Medium 30, `--color-foreground`. The wording is the course's, from touchscreen.js ("Showing live weather", "Showing the weather you chose", and the countdown "Live weather returns in m:ss"). Dot `--color-accent` on live weather, `--color-primary` while a visitor has the controls |
| Readings | Top 196, four columns 424 wide, 32 gap: Temperature, Wind speed, Cloud cover, Humidity. Label Barlow Medium 28, `--color-muted-foreground`; value numeric SemiBold 88, `--color-foreground`. Shows the weather driving the Display |
| Tab bar | Top 360, full width, 96 tall, `--color-card`, `--radius-xl`, 8 padding, 8 gap. Four tabs 80 tall, `--radius-lg`: Live, Custom, Past, Presets. Selected: `--color-primary` fill, Barlow SemiBold 30, `--color-primary-foreground`. Others: no fill, Barlow Medium 30, `--color-foreground` |
| Content area | Top 480, 560 tall. 24 gap between the main area and the right column |
| Back to live weather | Custom, Past and Presets: right column, 260 × 560, `--color-accent`, `--radius-xl`, 24 side padding. Radio icon 48 (lucide "radio"), 20 gap, then "Back to live weather", Barlow SemiBold 34, `--color-accent-foreground`, centered |

**Tab bar behavior**
- The gold selected pill is one piece that moves between tabs instead of jumping.
- Tap a tab: the pill slides to it over 250 ms (ease-out), and that screen opens when it arrives.
- Drag: press anywhere on the pill and drag along the bar. The pill follows the finger, staying inside the bar. On release it snaps to the tab under its center, over 250 ms, and that screen opens. A tiny movement (under 10 px) counts as a tap.
- While the pill passes over a tab, that tab's label switches to the selected style (`--color-primary-foreground`, SemiBold).
- With reduced motion on, the pill moves without sliding (no animation), and dragging still works.
- "Take the controls" also slides the pill to Custom.
- The tabs stay real buttons with their labels, so screen readers and keys still work.

**Returning to Live**
- When the Display goes back to live weather, the touchscreen goes back to the Live tab, with the pill sliding home. This happens when a visitor taps "Back to live weather" and when the 3-minute override ends.
- If a visitor only browses tabs without changing the weather, the touchscreen also goes back to Live 3 minutes after the last touch. Every touch restarts the count.
- It never moves while a finger is on the screen.

**Kiosk behavior**
- No zooming (pinch or double-tap), no long-press menu, no text selection, no dragging of images, and no scroll bounce. The cursor stays visible, so the page can be tested with a mouse.
- Sliders and the tab bar pill still drag normally.

**Pressed feedback**
- Every button (tabs, Take the controls, Back to live weather, preset cards, day chips) shows a pressed look while it's being touched: 90% brightness and 98% size, easing in and out over 100 ms.
- With reduced motion on: the brightness change only, with no size change.

**Screen readers**
- Each slider announces its value with its unit in words: "84 degrees Fahrenheit", "12 miles per hour", "40 percent cloud cover", "40 percent humidity". The Past hour slider announces the hour, for example "2 PM".

**Live**
| Part | Value |
|---|---|
| Info card | 1348 × 560, `--color-card`, `--radius-xl`, 48 padding. "The piece is following live Madison weather." Barlow SemiBold 36, `--color-foreground`. Below it "Last update [time]", Barlow Regular 26, `--color-muted-foreground` |
| What each input drives | Bottom of the card, two columns 612 wide, 28 gap: "Temperature — heat tint", "Wind speed — bead spacing", "Cloud cover — surface finish", "Humidity — porosity". Input Barlow Medium 30 `--color-foreground`; a 28 × 3 `--color-primary` dash, 14 gap each side; property Barlow Medium 30 `--color-muted-foreground`. A 2 px `--color-secondary` divider under each |
| Take the controls | Right, 420 × 560, `--color-primary`, `--radius-xl`. "Take the controls", Barlow SemiBold 44, `--color-primary-foreground`, centered. Opens Custom |

**Custom**
| Part | Value |
|---|---|
| Condition cards | 2 × 2 grid, each 744 × 270, 20 gap, `--color-card`, `--radius-xl`, 36 side padding. Label Barlow SemiBold 34 `--color-foreground` (top 32); value numeric SemiBold 56 `--color-foreground`, right-aligned; slider at top 120; min and max under it, numeric Medium 24, `--color-muted-foreground` |
| Slider | 88 tall touch area (tap to jump, then drag). Track 10 tall, `--color-input`, `--radius-sm`. Fill up to the thumb, 10 tall, `--color-primary`, `--radius-sm`. Thumb 44 circle, `--color-foreground`, 4 px `--color-ring` ring, centered on the value |

**Presets**
| Part | Value |
|---|---|
| Preset cards | Four cards, 362 × 560, 20 gap, `--radius-xl`, 32 padding: Hot, Windy, Overcast, Humid. Name Barlow SemiBold 40. Values from top 196, 52 apart: value numeric SemiBold 34, label Barlow Medium 24, 12 gap. Heat swatch at the bottom: 56 tall, `--radius-md`, left-to-right gradient |
| Card colors | Default: `--color-card`, name and values `--color-foreground`, labels `--color-muted-foreground`. Selected: `--color-primary`, all text `--color-primary-foreground` |
| Swatches | Hot: stainless-300, heat-straw-500, heat-violet-500, heat-blue-500, stainless-600. Windy: stainless-300, stainless-300, heat-straw-500. Overcast: stainless-300, stainless-300, stainless-600. Humid: stainless-300, heat-straw-500, heat-bronze-500 (the `--color-stainless-*` and `--color-heat-*` tokens) |
| What a card does | Sets all four inputs to its values (Presets row) as one visitor change: the Display follows, the status line and 3:00 countdown start, and Back to live weather works |

**Past**
| Part | Value |
|---|---|
| Past card | 1508 × 560, `--color-card`, `--radius-xl`, 40 padding |
| Day chips | Seven, 190 × 112, about 16 gap, `--radius-lg`, the last 7 days ending with "Today". Weekday Barlow Medium 26, date Barlow SemiBold 32. Default: `--color-input`, weekday `--color-muted-foreground`, date `--color-foreground`. Selected: `--color-accent`, both `--color-accent-foreground` |
| Showing | Top 272: "[Weekday], [Mon D] at [hour]", Barlow SemiBold 40, `--color-foreground` |
| Hour slider | Top 352, full card width, same slider as Custom. Marks under it: 12 AM, 6 AM, Noon, 6 PM, 11 PM, numeric Medium 24, `--color-muted-foreground` |
| Past data | Hourly temperature_2m, wind_speed_10m, cloud_cover and relative_humidity_2m for the last 7 days (6 past days plus today), fetched by the touchscreen page from Open-Meteo for the same place and units as weather.js (°F, mph), in Madison time (America/Chicago). Fetched when the page opens and again every hour |
| Past offline | If Open-Meteo can't be reached, use the hours the Display saved (see "When live weather can't load"). A day with no saved hours is shown at half opacity and can't be picked. On a saved day with missing hours, the hour slider snaps to the nearest saved hour. If today has nothing saved, the latest day with saved hours is selected |
| When opened | Today and the current hour are selected, but nothing changes on the Display until the visitor taps a day or moves the hour slider. Today's slider stops at the current hour |
| What a choice does | Sets all four inputs to the recorded weather for that day and hour (Touchscreen, Past row) as one visitor change: the Display follows, the status line and 3:00 countdown start, and Back to live weather works. Choosing a past hour clears a highlighted preset |

Known from the design: the Live card's dividers use `--color-secondary`, the same color as the card, so they don't show (kept as designed).

Reference frames and screen exports are in `design/`, all exported from Figma.

Reference frames (the 20 input studies, 2x):
- Temperature: `study-temperature-30f.png`, `study-temperature-50f.png`, `study-temperature-70f-nicest-day.png`, `study-temperature-85f.png`, `study-temperature-100f.png`
- Wind speed: `study-wind-0-5mph-nicest-day.png`, `study-wind-17-5mph.png`, `study-wind-30mph.png`, `study-wind-42-5mph.png`, `study-wind-55mph.png`
- Cloud cover: `study-cloud-0pct.png`, `study-cloud-10pct-nicest-day.png`, `study-cloud-40pct.png`, `study-cloud-70pct.png`, `study-cloud-100pct.png`
- Humidity: `study-humidity-0pct-nicest-day.png`, `study-humidity-25pct.png`, `study-humidity-50pct.png`, `study-humidity-75pct.png`, `study-humidity-100pct.png`

Touchscreen screens (1x): `touchscreen-live.png`, `touchscreen-custom.png`, `touchscreen-past.png`, `touchscreen-presets.png`
