# 🥗 NutriTrack Pro

A nutrition, fitness and body-composition tracker with the full premium-tier
feature set of a modern calorie-tracking app — no account, no server, no
subscription. Everything is stored in your browser on this computer.

## How to run

Double-click **`index.html`**, or use the **NutriTrack Pro** shortcut on your
desktop, which opens it in its own window.

No installation and no Node.js required — it is plain HTML, CSS and JavaScript.

## Features

### Food diary
- Four meals a day, each with its own running total and macro composition bar.
- Built-in database of **144 foods**, every one carrying full macro **and**
  micronutrient data per 100 g, with multiple serving sizes each.
- Ranked search that favours exact and word-boundary matches, and promotes your
  own foods and recipes above the database.
- Recent / Frequent / My Foods / Recipes / Meals tabs for one-tap repeat logging.
- Multi-select — tick several foods and add them together.
- Serving picker with 0.5× / 1× / 2× / 3× shortcuts and a live nutrition panel.
- **Barcode lookup against Open Food Facts** — camera scanning where the browser
  supports it, manual entry everywhere else.
- Copy a meal from any previous day, save a meal as a reusable combination, or
  clear a meal outright.
- Quick-add calories with optional macros; custom foods with optional micros.
- Per-day notes and food timestamps.

### Goals
- Calorie goal from **Mifflin–St Jeor** BMR × activity factor, adjusted by your
  target rate (0.25–1.0 kg/week) and floored at a safe minimum.
- Macro goals by **percentage or absolute grams**.
- **Per-meal calorie targets** — split the day's budget across meals.
- **Calorie cycling** — an independent goal for each day of the week.
- Net-calorie mode (exercise adds to the budget) — toggleable.
- Editable targets for fibre, sugar, saturated fat, sodium, cholesterol,
  potassium, calcium, iron and vitamins.
- Manual override if you would rather set the number yourself.

### Nutrition dashboard
- All 16 tracked nutrients against goal, for a single day or a 7-day average.
- Limits (sodium, saturated fat, sugar) scored as ceilings, not targets.
- Calories by meal, top calorie contributors, macro split donut.
- FDA-style nutrition-facts panel with % Daily Values.

### Exercise
- 53 cardio activities with **MET** values — burn = MET × bodyweight × hours, so
  it tracks your actual weight over time.
- 42 named strength exercises by muscle group, logged as sets × reps × load.
- Any estimate can be overridden with a figure from your own tracker.

### Progress
- Weight chart with a **7-day moving average** overlaid, over 30/90/180/365 days.
- Calorie history, BMI with category, average weekly rate of change.
- Seven body measurements with history and sparklines.
- 28-day consistency heat map, current streak and longest streak.
- Progress photos (downscaled and stored locally).

### Insights
A weekly digest where every observation is computed from your own data —
logging consistency, calorie adherence with the implied effect on your rate of
loss, protein and fibre adequacy, sodium, weekend-vs-weekday drift, trend-weight
direction, and training frequency.

### Recipes, meals and fasting
- Build a recipe from database foods, set how many servings it makes, and it
  becomes a loggable food with correct per-serving nutrition.
- Save any logged meal as a named combination.
- Fasting timer with 12:12 through 24-hour protocols, history and stats.

### Data
- CSV export for diary, measurements and workouts.
- Full JSON backup and restore.
- One-tap delete of everything.

## A note on Open Food Facts

[Open Food Facts](https://world.openfoodfacts.org) is a free, crowd-sourced
database of packaged products, available under the Open Database Licence.

**Barcode lookup works.** Type or scan a barcode and the product's full
nutrition is pulled in and saved locally so your history survives offline.

**Free-text online search does not work from a browser.** Their search server
does not send the `Access-Control-Allow-Origin` header that browsers require, so
the request is refused regardless of what the app does. This is a limitation on
their end, not a bug here. The app tries anyway, explains this if it fails, and
points you to the barcode lookup, which is the reliable route to the same data.

Because product records are community-entered, completeness varies. Any nutrient
a record omits stays blank rather than being counted as zero — that is why some
rows show a dash.

## Where is my data?

In this browser's local storage, tied to this folder. It never leaves your
computer. Two consequences worth knowing:

- A different browser shows a separate, empty copy.
- Clearing browser site data erases it.

Export a backup from **Settings** now and then.

## Notes on the numbers

- Composition values come from public food-composition tables, rounded to the
  precision a nutrition label carries. Accurate enough for tracking; not a lab
  analysis of what is actually on your plate.
- Mifflin–St Jeor carries roughly ±10% individual variance, and MET-based burn is
  a population average. Treat the trend over weeks as the signal, not any day.
- The nutrition score is a transparent heuristic, not a clinical measure.
- Nothing here is medical advice.

## Architecture

```
index.html
css/style.css
js/
  data.js          144-food composition table, 53 cardio METs, 42 strength, nutrient defs
  core.js          Pure domain logic — BMR/TDEE, macro maths, MET burn, BMI,
                   nutrition score, dates, storage, selectors, insights, CSV
  off.js           Open Food Facts client + BarcodeDetector wrapper
  charts.js        Hand-built SVG: ring, donut, bars, line, sparkline, heat strip
  instructions.js  The in-app guide
  ui.js            Eleven screens and all wiring
```

State is one object persisted to `localStorage` on a 250 ms debounce. Loading
merges saved data over defaults, so a save written by an older version still
opens after new fields are added. Diary entries snapshot the food they reference,
so editing a custom food never silently rewrites your history.

Data logged in the earlier FitTrack build is imported automatically the first
time this version opens.
