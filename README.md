# NutriTrack Pro

A nutrition, fitness and body-composition tracker built as a local-first web app —
the full premium-tier feature set of a modern calorie-tracking app, with no account,
no server and no subscription.

Everything is stored in your browser's `localStorage`. Nothing is uploaded anywhere.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle in dist/
npm run preview  # serve the built bundle
```

---

## What it does

### Food diary
- Four meals a day — breakfast, lunch, dinner and snacks — each with its own running
  totals and macro composition bar.
- A seeded food database of ~150 whole foods, packaged foods, restaurant items and
  supplements, every one carrying full macro **and** micronutrient data per 100 g.
- Ranked search that favours exact and word-boundary matches, and promotes your own
  foods and recipes above the database.
- Recent / Frequent / My Foods / Meals tabs so repeat logging is one or two taps.
- Multi-select: tick several foods and add them in one go.
- Per-entry serving picker with quick 0.5× / 1× / 2× / 3× multipliers and a live
  nutrition-facts panel that updates as you change the amount.
- Copy a meal from any previous day, save a meal as a reusable combination, or clear
  a meal outright.
- Quick-add calories: log a number with optional macros when you don't have the food.
- Barcode scanning via the platform `BarcodeDetector` API where available, with manual
  code entry everywhere else. Unrecognised codes flow straight into food creation and
  the barcode is remembered.
- Custom food creation with an optional micronutrient section.
- Free-text notes per day.

### Goals
- Calorie goal derived from **Mifflin–St Jeor** BMR × activity factor, with the deficit
  or surplus set by your target rate (0.25–1.0 kg/week) and floored at a safe minimum.
- Macro goals by **percentage** or, on Premium, by **absolute grams**.
- **Per-meal calorie targets** — split the day's budget across meals and the diary shows
  each meal against its own goal.
- **Calorie cycling** — an independent goal for each day of the week.
- Net-calorie mode: exercise burn is added back to the day's budget (toggleable).
- Editable targets for fibre, sugar, saturated fat, sodium, cholesterol, potassium,
  calcium and iron.
- Manual override for the calorie goal if you'd rather set it yourself.

### Nutrition dashboard *(Premium)*
- Every tracked nutrient against its goal, for a single day or as a 7-day daily average.
- Limits (sodium, saturated fat, sugar) are scored as ceilings, not targets.
- Calories by meal, top calorie contributors, and the macro split as a donut.
- A full FDA-style nutrition-facts panel with % Daily Values for any food, meal or day.

### Exercise
- 53 cardio activities with **MET** values — burn is computed as
  `MET × bodyweight(kg) × hours`, so it tracks your actual weight over time.
- 42 named strength exercises grouped by muscle group, logged as sets × reps × load.
- Any estimate can be overridden with a figure from your own tracker.

### Progress
- Weight chart with a 7-day moving average overlaid, so day-to-day water noise doesn't
  read as real change. 30 / 90 / 180 / 365-day ranges.
- Calorie history, BMI with category, average weekly rate of change over the last 28 days.
- Seven body measurements (neck, chest, waist, hips, thigh, arm, calf) with history.
- A 28-day consistency heat map, current streak and longest streak.

### Insights *(Premium)*
A weekly digest where every observation is computed from your own data — logging
consistency, calorie adherence with the implied effect on your rate of loss, protein
and fibre adequacy, sodium, weekend-vs-weekday drift, trend-weight direction against
your stated goal, and training frequency.

### Recipes and meals
- Build a recipe from database foods, set how many servings it makes, and it becomes a
  loggable food with correct per-serving nutrition.
- Save any logged meal as a named combination and re-log the whole thing in one tap.

### Fasting *(Premium)*
Live timer with 12:12 through 24-hour protocols, target-end time, completion history
and aggregate stats.

### Data
- CSV export for the diary, body measurements and workouts *(Premium)*.
- Full JSON backup and restore, always available.
- One-tap delete of everything.

---

## Architecture

```
src/
  lib/          Pure domain logic — no React
    types.ts        Domain model
    nutrition.ts    BMR/TDEE, macro maths, MET burn, BMI, nutrition score
    date.ts         ISO date handling, formatting, ranges
    storage.ts      localStorage persistence with forward-compatible hydration
    csv.ts          Export serialisers
  data/
    foods.ts        Seeded food database (per-100 g composition table)
    exercises.ts    Cardio METs + strength catalogue
  state/
    store.tsx       Context + reducer, debounced persistence
    selectors.ts    Day summaries, streaks, nutrient goal resolution
  components/
    ui/             Design-system primitives + a 40-icon inline SVG set
    charts/         Ring, Donut, Bar, Line, Sparkline, StackedBar, HeatStrip
    …               Food search, food detail, barcode scanner, nutrition facts
  screens/          One file per route
```

**No runtime dependencies beyond React.** The charts are hand-built SVG rather than a
charting library — that keeps the bundle at ~109 kB gzipped and lets every visual sit
exactly on the app's design tokens in both light and dark themes.

**State** is a single reducer over one `AppState` object, persisted to `localStorage` on
a 250 ms debounce. Loading merges saved data over defaults, so a save written by an
older version still opens after new fields are added.

**Diary entries snapshot the food they reference** rather than pointing at it, so editing
a custom food never silently rewrites your history.

---

## Notes on the numbers

- Composition values come from public food-composition tables and are rounded to the
  precision a nutrition label carries. They're accurate enough for tracking; they are
  not a substitute for a lab analysis of what's actually on your plate.
- Calorie and burn figures from *any* tracker are estimates. Mifflin–St Jeor carries
  roughly ±10% individual variance, and MET-based burn is a population average. Treat
  the trend over weeks as the signal, not any single day.
- The nutrition score is a transparent heuristic (protein and fibre adequacy up;
  saturated fat, added sugar, sodium and large calorie overshoot down) — a nudge, not a
  clinical measure.
- Nothing here is medical advice.

---

## Browser support

Modern evergreen browsers. Live barcode scanning needs the `BarcodeDetector` API
(Chrome/Edge on Android and desktop, Safari 17+); everywhere else the scanner falls back
to manual entry of the code, which works universally.
