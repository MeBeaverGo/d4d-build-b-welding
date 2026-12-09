# Build B evaluation: Welding

The build checked against `SPEC.md` and the reference frames in `design/`.

## Mismatches

| What I checked | What the spec says | What the build did | Fix in |
|---|---|---|---|
| Weld motion on the Display (ideal day, no input changing) | Nothing about motion beyond the 2-second settle. The reference frames are stills | The bead pattern drifts slowly along the weld (faster with more wind), and the weld sways and the heat swirl drifts gently, as in the Figma shader's Lovable port | Spec: say the weld drifts slowly along its length (speed rising with wind) and sways gently, and give the values from `reference/weld-shader-reference.js` (`travel`, `sway`, `uDrift`) |
| Display with reduced motion turned on (macOS: Accessibility › Display › Reduce motion) | Nothing for the Display. The Touchscreen layout covers reduced motion for the tab bar and pressed feedback only | The drift slows to 15% and the sway and swirl stop | Spec: add the Display's reduced-motion behavior |
| Display vs reference frames, bottom of the screen | The Caption band section: a 421 px band at the bottom, at all times | The band covers the bottom of the weld. The `design/study-*.png` exports are the weld layer only, without the caption band | Spec: say the reference frames show the weld without the caption band, so the band is expected on the Display |
| Custom slider values vs `design/touchscreen-custom.png` | Value shown in the card, no format given | "84 °F" with a space (written by the course file touchscreen.js). The Figma screen shows "84°F" | Spec: say the value format comes from touchscreen.js ("84 °F", "12 mph", "40 %") |
| Status line vs `design/touchscreen-*.png` | The course wording from touchscreen.js ("Showing live weather", "Showing the weather you chose", "Live weather returns in m:ss") | Course wording. The Figma screens show "Live weather" and "Set by you · back to live in 2:41" | Spec (already done: SPEC.md records the course wording as a deliberate choice) |


## Checks

**1. Each input at the low and high end of its range, compared with `design/`** (checked by Stephen, Dec 8)

| Input | Low end | Compared with | High end | Compared with |
|---|---|---|---|---|
| Temperature | 30°F | `study-temperature-30f.png` | 100°F | `study-temperature-100f.png` |
| Wind speed | 0 mph | `study-wind-0-5mph-nicest-day.png` | 55 mph | `study-wind-55mph.png` |
| Cloud cover | 0% | `study-cloud-0pct.png` | 100% | `study-cloud-100pct.png` |
| Humidity | 0% | `study-humidity-0pct-nicest-day.png` | 100% | `study-humidity-100pct.png` |

Result: all eight settings match their reference frames, apart from the motion and the caption band logged under Mismatches.

Note: the reference frames hold the other three inputs at the Ideal day (70°F, 3 mph, 10% cloud, 0% humidity). To compare fairly, set the other sliders to those values first.

**2. Search the project for `-[` (Cmd + Shift + F in VS Code)**
Result: no hits in the project's own files (`index.html`, `touchscreen.html`, `sketch.js`, `touchscreen-ui.js`, `app.css`). The only text hit is the course README's `d4d-build-b-[firstname]`, which is the repository name pattern, not a class. Other hits are inside `node_modules/` (Tailwind's own code) and binary files. No arbitrary values replace tokens.

**3. Search `sketch.js` for `#` and `rgb(`**
Result: one `#`, in `#define uTint uWeldTint`, a shader instruction that renames a uniform, not a color. No `rgb(`. Every Display color comes from `token()`: the eight heat-ramp stops and the five steel colors. `touchscreen-ui.js`, `touchscreen.html` and `index.html` also have no hex or `rgb()` colors.

**4. One Tailwind class in plain CSS**
`aria-pressed:bg-primary` on the preset cards becomes:

```css
.aria-pressed\:bg-primary[aria-pressed="true"] {
  background-color: var(--color-primary);
}
```

It gives a preset card the gold `--color-primary` background only while its `aria-pressed` attribute is `"true"`, which touchscreen.js sets on the tapped card. So the selected look comes from the same attribute screen readers use.

**5. Frame rate** (checked by Stephen, Dec 8, Safari on a MacBook Air)
In the Display window: Cmd + Option + J, type `frameRate()`, press Return. Do it a few times while the weld moves.
Result: 52.6 to 62.5 frames per second over five readings (62.5, 52.6, 52.6, 58.8, 58.8). The p5.js reference treats 24 and above as smooth, so this passes. Still to check on the Mac mini that will run the installation.
