/* NutriTrack Pro — core domain logic.
   Pure functions plus the persistent store. No DOM access in this file. */

/* ================= Dates ================= */
const DAY_MS = 86400000;
function today() { return toISO(new Date()); }
function toISO(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function fromISO(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function addDays(iso, n) { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); }
function weekdayOf(iso) { return fromISO(iso).getDay(); }
function rangeEnding(iso, days) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) out.push(addDays(iso, -i));
  return out;
}
function formatDate(iso) {
  if (iso === today()) return 'Today';
  if (iso === addDays(today(), -1)) return 'Yesterday';
  if (iso === addDays(today(), 1)) return 'Tomorrow';
  return fromISO(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
function formatDateLong(iso) {
  return fromISO(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}
function formatClock(ms) {
  return new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/* ================= Units ================= */
const KG_PER_LB = 0.45359237;
const toKg = lb => lb * KG_PER_LB;
const toLb = kg => kg / KG_PER_LB;
const toCm = inches => inches * 2.54;
const toInch = cm => cm / 2.54;

function formatWeight(kg, units, digits) {
  digits = digits == null ? 1 : digits;
  return units === 'metric' ? kg.toFixed(digits) + ' kg' : toLb(kg).toFixed(digits) + ' lb';
}
function weightDisplay(kg, units) { return units === 'metric' ? kg : toLb(kg); }
function weightToKg(v, units) { return units === 'metric' ? v : toKg(v); }
function formatHeight(cm, units) {
  if (units === 'metric') return Math.round(cm) + ' cm';
  const ti = toInch(cm), ft = Math.floor(ti / 12);
  return ft + "' " + Math.round(ti - ft * 12) + '"';
}
function formatLength(cm, units) {
  return units === 'metric' ? cm.toFixed(1) + ' cm' : toInch(cm).toFixed(1) + ' in';
}

/* ================= Nutrition maths ================= */
const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 };
const KCAL_PER_KG = 7700;

function bmrOf(sex, weightKg, heightCm, age) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}
function ageOf(profile) { return new Date().getFullYear() - profile.birthYear; }
function tdeeOf(profile, weightKg) {
  return bmrOf(profile.sex, weightKg, profile.heightCm, ageOf(profile)) * ACTIVITY_FACTORS[profile.activity];
}
/** Daily calorie goal, floored at a safe minimum the way commercial trackers clamp. */
function calorieGoal(profile, weightKg) {
  if (profile.calorieGoalOverride) return profile.calorieGoalOverride;
  const maintenance = tdeeOf(profile, weightKg);
  const delta = (profile.rateKgPerWeek * KCAL_PER_KG) / 7;
  let goal = maintenance;
  if (profile.goal === 'lose') goal = maintenance - delta;
  if (profile.goal === 'gain') goal = maintenance + delta;
  const floor = profile.sex === 'female' ? 1200 : 1500;
  return Math.round(Math.max(goal, floor) / 10) * 10;
}
/** Calorie cycling — an independent goal per weekday. */
function calorieGoalForDay(profile, weightKg, weekday) {
  const custom = profile.weeklyCalorieGoals;
  if (custom && custom[weekday] > 0) return custom[weekday];
  return calorieGoal(profile, weightKg);
}
function macroTargets(goals, calories) {
  if (goals.mode === 'grams') {
    return { protein: Math.round(goals.proteinG), carbs: Math.round(goals.carbsG), fat: Math.round(goals.fatG) };
  }
  return {
    protein: Math.round(calories * (goals.proteinPct / 100) / KCAL_PER_G.protein),
    carbs: Math.round(calories * (goals.carbsPct / 100) / KCAL_PER_G.carbs),
    fat: Math.round(calories * (goals.fatPct / 100) / KCAL_PER_G.fat),
  };
}
function caloriesFromMacros(p, c, f) {
  return p * KCAL_PER_G.protein + c * KCAL_PER_G.carbs + f * KCAL_PER_G.fat;
}
function emptyNutrients() { return { calories: 0, protein: 0, carbs: 0, fat: 0 }; }
function scaleNutrients(n, factor) {
  const out = {};
  for (const k of NUTRIENT_KEYS) if (typeof n[k] === 'number') out[k] = n[k] * factor;
  return out;
}
function addNutrients(a, b) {
  const out = {};
  for (const k of NUTRIENT_KEYS) {
    const va = a[k], vb = b[k];
    if (typeof va === 'number' || typeof vb === 'number') out[k] = (va || 0) + (vb || 0);
  }
  ['calories', 'protein', 'carbs', 'fat'].forEach(k => { out[k] = (a[k] || 0) + (b[k] || 0); });
  return out;
}
function sumNutrients(list) { return list.reduce(addNutrients, emptyNutrients()); }

/** Nutrients for a food at a given serving index and quantity. */
function entryNutrients(food, quantity, servingIndex) {
  const servings = food.servings || [{ label: '1 serving', factor: 1 }];
  const serving = servings[servingIndex] || servings[food.defaultServing || 0];
  let factor;
  if (food.per100) {
    // Base nutrients are per 100 g; serving.factor is grams/100.
    factor = (serving ? serving.factor : 1) * quantity;
  } else {
    const base = servings[food.defaultServing || 0];
    const baseFactor = base ? base.factor || 1 : 1;
    factor = ((serving ? serving.factor : 1) / baseFactor) * quantity;
  }
  return scaleNutrients(food.nutrients, factor);
}
function diaryEntryNutrients(e) { return entryNutrients(e.food, e.quantity, e.servingIndex); }
function totalFor(entries) { return sumNutrients(entries.map(diaryEntryNutrients)); }

function macroSplit(n) {
  const p = (n.protein || 0) * 4, c = (n.carbs || 0) * 4, f = (n.fat || 0) * 9;
  const t = p + c + f;
  if (t <= 0) return { protein: 0, carbs: 0, fat: 0 };
  return { protein: Math.round(p / t * 100), carbs: Math.round(c / t * 100), fat: Math.round(f / t * 100) };
}
/** Net carbs = total carbohydrate minus fibre (keto mode). */
function netCarbs(n) { return Math.max(0, (n.carbs || 0) - (n.fiber || 0)); }

function cardioCalories(met, weightKg, minutes) { return Math.round(met * weightKg * (minutes / 60)); }
function strengthCalories(weightKg, minutes) { return cardioCalories(5, weightKg, minutes); }

function bmiOf(weightKg, heightCm) { const m = heightCm / 100; return weightKg / (m * m); }
function bmiCategory(v) {
  if (v < 18.5) return { label: 'Underweight', tone: 'warn' };
  if (v < 25) return { label: 'Healthy', tone: 'good' };
  if (v < 30) return { label: 'Overweight', tone: 'warn' };
  return { label: 'Obese', tone: 'bad' };
}

/** Transparent 0–100 heuristic: protein & fibre up; sat fat, sugar, sodium, overshoot down. */
function nutritionScore(n, targets) {
  if ((n.calories || 0) < 50) return 0;
  let score = 50;
  score += Math.min((n.protein || 0) / Math.max(targets.protein, 1), 1.2) * 20;
  score += Math.min((n.fiber || 0) / Math.max(targets.fiber, 1), 1) * 15;
  const satPct = ((n.satFat || 0) * 9) / Math.max(n.calories, 1);
  if (satPct > 0.1) score -= Math.min((satPct - 0.1) * 200, 15);
  const sugarPct = ((n.addedSugar != null ? n.addedSugar : n.sugar || 0) * 4) / Math.max(n.calories, 1);
  if (sugarPct > 0.1) score -= Math.min((sugarPct - 0.1) * 120, 15);
  if ((n.sodium || 0) > 2300) score -= Math.min(((n.sodium - 2300) / 1000) * 10, 12);
  const calRatio = n.calories / Math.max(targets.calories, 1);
  if (calRatio > 1.15) score -= Math.min((calRatio - 1.15) * 60, 15);
  return Math.max(0, Math.min(100, Math.round(score)));
}

/* ================= State ================= */
const STORAGE_KEY = 'nutritrack-pro';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function defaultProfile() {
  return {
    name: '', sex: 'male', birthYear: new Date().getFullYear() - 35, heightCm: 175,
    startWeightKg: 80, goalWeightKg: 75, activity: 'lightly-active',
    goal: 'lose', rateKgPerWeek: 0.5, units: 'metric',
    calorieGoalOverride: 0, weeklyCalorieGoals: [0, 0, 0, 0, 0, 0, 0],
    macroGoals: { mode: 'percent', proteinPct: 25, carbsPct: 45, fatPct: 30, proteinG: 150, carbsG: 200, fatG: 65 },
    mealGoals: { breakfast: 25, lunch: 30, dinner: 35, snacks: 10 },
    nutrientGoals: {
      fiber: 28, sugar: 50, satFat: 20, sodium: 2300, cholesterol: 300,
      potassium: 4700, calcium: 1300, iron: 18, vitaminC: 90, vitaminA: 900, vitaminD: 20,
    },
    waterGoalMl: 2000, waterCupMl: 250,
    exerciseAdjustsGoal: true, fastingTargetHours: 16,
    netCarbMode: false, showTimestamps: true,
    onlineSearch: true, onboarded: false, createdAt: Date.now(),
  };
}
function defaultState() {
  return {
    version: 3, profile: defaultProfile(),
    customFoods: [], recentFoodIds: [], frequentFoodIds: [],
    diary: [], exercises: [], weights: [], measurements: [], water: [],
    recipes: [], savedMeals: [], fasting: [], photos: [],
    completedDays: [], notes: {},
  };
}

let state = loadState();

function loadState() {
  const base = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) { migrateLegacy(base); return base; }
    const saved = JSON.parse(raw);
    // Merge over defaults so saves from older versions still open.
    const merged = Object.assign(base, saved);
    merged.profile = Object.assign(base.profile, saved.profile || {});
    merged.profile.macroGoals = Object.assign(defaultProfile().macroGoals, (saved.profile || {}).macroGoals || {});
    merged.profile.mealGoals = Object.assign(defaultProfile().mealGoals, (saved.profile || {}).mealGoals || {});
    merged.profile.nutrientGoals = Object.assign(defaultProfile().nutrientGoals, (saved.profile || {}).nutrientGoals || {});
    return merged;
  } catch (e) {
    console.warn('Could not read saved data, starting fresh.', e);
    return base;
  }
}

/** Carry over anything logged in the earlier FitTrack build. */
function migrateLegacy(target) {
  let old;
  try { old = JSON.parse(localStorage.getItem('fittrack') || 'null'); } catch (e) { return; }
  if (!old) return;
  const p = old.profile || {};
  if (p.heightCm) target.profile.heightCm = p.heightCm;
  if (p.age) target.profile.birthYear = new Date().getFullYear() - p.age;
  if (p.sex) target.profile.sex = p.sex;
  if (p.units === 'lb') target.profile.units = 'imperial';
  if (p.weight) target.profile.startWeightKg = p.units === 'lb' ? toKg(p.weight) : p.weight;
  (old.weights || []).forEach(w => target.weights.push({ date: w.date, weightKg: w.kg }));
  const slotOf = { Breakfast: 'breakfast', Lunch: 'lunch', Dinner: 'dinner', Snacks: 'snacks' };
  Object.keys(old.days || {}).forEach(date => {
    const day = old.days[date];
    Object.keys(day.meals || {}).forEach(meal => {
      (day.meals[meal] || []).forEach(e => {
        const food = {
          id: uid(), name: e.n, source: 'custom',
          servings: [{ label: e.s || '1 serving', factor: 1 }], defaultServing: 0,
          nutrients: { calories: e.k, protein: e.p, carbs: e.c, fat: e.f },
        };
        target.diary.push({
          id: uid(), date, meal: slotOf[meal] || 'snacks', foodId: food.id,
          food, quantity: e.qty || 1, servingIndex: 0, loggedAt: fromISO(date).getTime(),
        });
      });
    });
    (day.exercise || []).forEach(x => target.exercises.push({
      id: uid(), date, type: 'cardio', name: x.n, minutes: x.min,
      caloriesBurned: x.cal, loggedAt: fromISO(date).getTime(),
    }));
    if (day.water) target.water.push({ date, ml: day.water * 250 });
  });
  (old.customFoods || []).forEach(f => target.customFoods.push({
    id: uid(), name: f.n, source: 'custom', createdAt: Date.now(),
    servings: [{ label: f.s || '1 serving', factor: 1 }], defaultServing: 0,
    nutrients: { calories: f.k, protein: f.p, carbs: f.c, fat: f.f },
  }));
  target.migratedFromFitTrack = true;
}

let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.warn('Save failed — storage may be full.', e); }
  }, 250);
}
function saveNow() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

/* ================= Selectors ================= */
/** Most recent logged weight at or before a date, else the profile start weight. */
function weightOn(date) {
  const prior = state.weights.filter(w => w.date <= date).sort((a, b) => b.date.localeCompare(a.date));
  if (prior.length) return prior[0].weightKg;
  const any = state.weights.slice().sort((a, b) => a.date.localeCompare(b.date))[0];
  return any ? any.weightKg : state.profile.startWeightKg;
}
function currentWeight() { return weightOn(today()); }

function entriesFor(date) {
  return state.diary.filter(e => e.date === date).sort((a, b) => a.loggedAt - b.loggedAt);
}

function daySummary(date) {
  const profile = state.profile;
  const weightKg = weightOn(date);
  const entries = entriesFor(date);
  const byMeal = {}, mealTotals = {};
  MEAL_SLOTS.forEach(m => {
    byMeal[m] = entries.filter(e => e.meal === m);
    mealTotals[m] = sumNutrients(byMeal[m].map(diaryEntryNutrients));
  });
  const totals = entries.length ? sumNutrients(entries.map(diaryEntryNutrients)) : emptyNutrients();
  const exercises = state.exercises.filter(e => e.date === date);
  const exerciseCalories = exercises.reduce((s, e) => s + e.caloriesBurned, 0);
  const baseGoal = calorieGoalForDay(profile, weightKg, weekdayOf(date));
  const goal = profile.exerciseAdjustsGoal ? baseGoal + exerciseCalories : baseGoal;
  const targets = macroTargets(profile.macroGoals, baseGoal);
  const waterRec = state.water.find(w => w.date === date);
  const waterMl = waterRec ? waterRec.ml : 0;
  return {
    date, entries, byMeal, mealTotals, totals, exercises, exerciseCalories,
    baseGoal, goal, remaining: Math.round(goal - (totals.calories || 0)),
    macroTargets: targets, waterMl,
    score: nutritionScore(totals, { calories: baseGoal, protein: targets.protein, fiber: profile.nutrientGoals.fiber }),
    complete: state.completedDays.indexOf(date) !== -1,
    logged: entries.length > 0 || exercises.length > 0 || waterMl > 0,
  };
}

function mealCalorieGoal(meal, dayGoal) {
  return Math.round(dayGoal * (state.profile.mealGoals[meal] || 0) / 100);
}

function goalForNutrient(key, dayGoal) {
  const g = state.profile.nutrientGoals;
  const t = macroTargets(state.profile.macroGoals, dayGoal);
  switch (key) {
    case 'calories': return dayGoal;
    case 'protein': return t.protein;
    case 'carbs': return t.carbs;
    case 'fat': return t.fat;
    default: return g[key];
  }
}

function currentStreak() {
  const done = new Set(state.completedDays);
  let cursor = done.has(today()) ? today() : addDays(today(), -1);
  let streak = 0;
  while (done.has(cursor)) { streak++; cursor = addDays(cursor, -1); }
  return streak;
}
function longestStreak() {
  const sorted = state.completedDays.slice().sort();
  let best = 0, run = 0, prev = null;
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}
function movingAverage(values, window) {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1).filter(v => v != null);
    if (!slice.length) return null;
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });
}
function weightSeries(dates) {
  const map = new Map(state.weights.map(w => [w.date, w.weightKg]));
  return dates.map(d => (map.has(d) ? map.get(d) : null));
}

/** Average kg/week over the trailing window, from the trend line. */
function weeklyRateOfChange(days) {
  days = days || 28;
  const dates = rangeEnding(today(), days);
  const avg = movingAverage(weightSeries(dates), 7).filter(v => v != null);
  if (avg.length < 2) return null;
  return (avg[avg.length - 1] - avg[0]) / (days / 7);
}

/* ================= Mutations ================= */
function logFood(date, meal, food, quantity, servingIndex, loggedAt) {
  state.diary.push({
    id: uid(), date, meal, foodId: food.id, food: JSON.parse(JSON.stringify(food)),
    quantity, servingIndex, loggedAt: loggedAt || Date.now(),
  });
  noteFoodUse(food);
  save();
}
function noteFoodUse(food) {
  if (food.source === 'quick-add') return;
  state.recentFoodIds = [food.id].concat(state.recentFoodIds.filter(id => id !== food.id)).slice(0, 40);
  state.frequentFoodIds.push(food.id);
  if (state.frequentFoodIds.length > 800) state.frequentFoodIds = state.frequentFoodIds.slice(-500);
}
function removeEntry(id) { state.diary = state.diary.filter(e => e.id !== id); save(); }

function foodById(id) {
  return FOOD_DATABASE.find(f => f.id === id)
    || state.customFoods.find(f => f.id === id)
    || recipeFoods().find(f => f.id === id);
}

/** Recipes surface in search as loggable foods with per-serving nutrition. */
function recipeFoods() {
  return state.recipes.map(r => {
    const total = sumNutrients(r.ingredients.map(i => entryNutrients(i.food, i.quantity, i.servingIndex)));
    const per = scaleNutrients(total, 1 / Math.max(1, r.servings));
    return {
      id: 'recipe-' + r.id, name: r.name, source: 'recipe', recipeId: r.id,
      nutrients: per, defaultServing: 0,
      servings: [{ label: '1 serving', factor: 1 }, { label: 'Whole recipe (' + r.servings + ')', factor: r.servings }],
    };
  });
}

function searchableFoods() {
  return state.customFoods.concat(recipeFoods()).concat(FOOD_DATABASE);
}

/** Ranked search: exact, then prefix, then word-boundary, then substring.
    User foods and recipes outrank the seeded database at equal relevance. */
function searchFoods(query, limit) {
  limit = limit || 60;
  const q = query.trim().toLowerCase();
  const list = searchableFoods();
  if (!q) return list.slice(0, limit);
  const scored = [];
  for (const f of list) {
    const name = f.name.toLowerCase();
    const brand = (f.brand || '').toLowerCase();
    let s = -1;
    if (name === q) s = 0;
    else if (name.startsWith(q)) s = 1;
    else if (new RegExp('\\b' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(name)) s = 2;
    else if (name.includes(q)) s = 3;
    else if (brand.includes(q)) s = 4;
    else if ((f.category || '').toLowerCase().includes(q)) s = 5;
    if (s >= 0) {
      if (f.source === 'custom' || f.source === 'recipe') s -= 0.5;
      scored.push({ f, s });
    }
  }
  scored.sort((a, b) => a.s - b.s || a.f.name.length - b.f.name.length);
  return scored.slice(0, limit).map(x => x.f);
}

function recentFoods() {
  return state.recentFoodIds.map(foodById).filter(Boolean).slice(0, 30);
}
function frequentFoods() {
  const counts = {};
  state.frequentFoodIds.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
  return Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a])
    .map(foodById).filter(Boolean).slice(0, 30);
}

/* ================= Insights ================= */
/** Weekly digest — every line computed from the user's own data. */
function weeklyInsights() {
  const dates = rangeEnding(today(), 7);
  const summaries = dates.map(daySummary);
  const logged = summaries.filter(s => s.logged);
  const out = [];
  const profile = state.profile;

  out.push({
    title: 'Logging consistency',
    value: logged.length + ' of 7 days',
    tone: logged.length >= 6 ? 'good' : logged.length >= 4 ? 'warn' : 'bad',
    body: logged.length >= 6
      ? 'Strong week. Consistent logging is the single best predictor of whether tracking works.'
      : logged.length >= 4
        ? 'Reasonable, but the gaps hide the days that matter most. Aim for six.'
        : 'Too many gaps to draw conclusions from. Try logging even the rough days.',
  });

  if (logged.length) {
    const avgCal = logged.reduce((s, d) => s + (d.totals.calories || 0), 0) / logged.length;
    const avgGoal = logged.reduce((s, d) => s + d.baseGoal, 0) / logged.length;
    const diff = avgCal - avgGoal;
    const kgPerWeek = (diff * 7) / KCAL_PER_KG;
    out.push({
      title: 'Calorie adherence',
      value: Math.round(avgCal) + ' avg vs ' + Math.round(avgGoal) + ' goal',
      tone: Math.abs(diff) < 150 ? 'good' : Math.abs(diff) < 350 ? 'warn' : 'bad',
      body: Math.abs(diff) < 60
        ? 'Essentially on target.'
        : (diff > 0 ? 'Running about ' + Math.round(diff) + ' kcal over goal each day' : 'Running about ' + Math.round(-diff) + ' kcal under goal each day') +
          ', which works out to roughly ' + Math.abs(kgPerWeek).toFixed(2) + ' kg/week ' + (diff > 0 ? 'gained' : 'lost') + ' relative to maintenance.',
    });

    const avgProtein = logged.reduce((s, d) => s + (d.totals.protein || 0), 0) / logged.length;
    const pTarget = macroTargets(profile.macroGoals, logged[0].baseGoal).protein;
    out.push({
      title: 'Protein',
      value: Math.round(avgProtein) + ' g/day vs ' + pTarget + ' g target',
      tone: avgProtein >= pTarget * 0.9 ? 'good' : avgProtein >= pTarget * 0.7 ? 'warn' : 'bad',
      body: avgProtein >= pTarget * 0.9
        ? 'Comfortably adequate, which helps preserve lean mass in a deficit.'
        : 'Below target. Protein is the macro worth defending when calories are limited.',
    });

    const avgFiber = logged.reduce((s, d) => s + (d.totals.fiber || 0), 0) / logged.length;
    out.push({
      title: 'Fibre',
      value: Math.round(avgFiber) + ' g/day vs ' + profile.nutrientGoals.fiber + ' g target',
      tone: avgFiber >= profile.nutrientGoals.fiber * 0.9 ? 'good' : avgFiber >= profile.nutrientGoals.fiber * 0.6 ? 'warn' : 'bad',
      body: avgFiber >= profile.nutrientGoals.fiber * 0.9
        ? 'Good intake — helps with satiety on fewer calories.'
        : 'Low. Most of the gap usually closes with more vegetables, legumes and whole grains.',
    });

    const avgSodium = logged.reduce((s, d) => s + (d.totals.sodium || 0), 0) / logged.length;
    if (avgSodium > 0) {
      out.push({
        title: 'Sodium',
        value: Math.round(avgSodium) + ' mg/day',
        tone: avgSodium <= 2300 ? 'good' : avgSodium <= 3000 ? 'warn' : 'bad',
        body: avgSodium <= 2300 ? 'Within the usual daily limit.'
          : 'Above the 2,300 mg guideline. Most of it typically comes from packaged and restaurant food, not the salt shaker.',
      });
    }

    const weekend = logged.filter(d => [0, 6].includes(weekdayOf(d.date)));
    const week = logged.filter(d => ![0, 6].includes(weekdayOf(d.date)));
    if (weekend.length && week.length) {
      const we = weekend.reduce((s, d) => s + d.totals.calories, 0) / weekend.length;
      const wd = week.reduce((s, d) => s + d.totals.calories, 0) / week.length;
      const drift = we - wd;
      out.push({
        title: 'Weekend drift',
        value: (drift >= 0 ? '+' : '') + Math.round(drift) + ' kcal on weekends',
        tone: Math.abs(drift) < 200 ? 'good' : Math.abs(drift) < 500 ? 'warn' : 'bad',
        body: Math.abs(drift) < 200
          ? 'Weekends look much like weekdays, which keeps the weekly average predictable.'
          : 'Two heavy weekend days can cancel a well-run week. This is the most common reason a deficit stalls.',
      });
    }
  }

  const rate = weeklyRateOfChange(28);
  if (rate != null) {
    const wantLoss = profile.goal === 'lose';
    const moving = Math.abs(rate) > 0.05;
    const rightWay = !moving ? profile.goal === 'maintain' : (wantLoss ? rate < 0 : profile.goal === 'gain' ? rate > 0 : false);
    out.push({
      title: 'Trend weight',
      value: (rate >= 0 ? '+' : '') + formatWeight(Math.abs(rate) * (rate < 0 ? -1 : 1), profile.units, 2) + '/week',
      tone: rightWay ? 'good' : 'warn',
      body: !moving
        ? 'Essentially flat over the last four weeks.'
        : rightWay ? 'Moving in the direction you asked for.'
          : 'Moving against your stated goal. Worth re-checking your calorie target or how portions are being estimated.',
    });
  }

  const workouts = state.exercises.filter(e => dates.includes(e.date));
  const sessionDays = new Set(workouts.map(e => e.date)).size;
  out.push({
    title: 'Training',
    value: sessionDays + ' active day' + (sessionDays === 1 ? '' : 's'),
    tone: sessionDays >= 3 ? 'good' : sessionDays >= 1 ? 'warn' : 'bad',
    body: sessionDays >= 3 ? 'Solid frequency.'
      : sessionDays >= 1 ? 'Some activity logged. Three sessions a week is a common target.'
        : 'No exercise logged this week.',
  });

  return out;
}

/** Foods contributing the most calories over a date range. */
function topContributors(dates, limit) {
  const map = new Map();
  state.diary.filter(e => dates.includes(e.date)).forEach(e => {
    const n = diaryEntryNutrients(e);
    const cur = map.get(e.food.name) || { name: e.food.name, calories: 0, count: 0 };
    cur.calories += n.calories || 0;
    cur.count += 1;
    map.set(e.food.name, cur);
  });
  return [...map.values()].sort((a, b) => b.calories - a.calories).slice(0, limit || 8);
}

/* ================= CSV export ================= */
function csvEscape(v) {
  const s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCSV(headers, rows) {
  return [headers.join(','), ...rows.map(r => r.map(csvEscape).join(','))].join('\n');
}
function diaryCSV() {
  const rows = state.diary.slice().sort((a, b) => a.date.localeCompare(b.date) || a.loggedAt - b.loggedAt).map(e => {
    const n = diaryEntryNutrients(e);
    const serving = (e.food.servings || [])[e.servingIndex];
    return [e.date, MEAL_LABELS[e.meal], e.food.name, e.food.brand || '',
      e.quantity, serving ? serving.label : '',
      Math.round(n.calories || 0), r1(n.protein), r1(n.carbs), r1(n.fat),
      r1(n.fiber), r1(n.sugar), r1(n.satFat), Math.round(n.sodium || 0)];
  });
  return toCSV(['Date', 'Meal', 'Food', 'Brand', 'Quantity', 'Serving', 'Calories',
    'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Fibre (g)', 'Sugar (g)', 'Sat Fat (g)', 'Sodium (mg)'], rows);
}
function measurementsCSV() {
  const rows = state.weights.slice().sort((a, b) => a.date.localeCompare(b.date))
    .map(w => [w.date, 'Weight', w.weightKg.toFixed(2), 'kg']);
  state.measurements.slice().sort((a, b) => a.date.localeCompare(b.date))
    .forEach(m => rows.push([m.date, m.key, m.cm.toFixed(1), 'cm']));
  return toCSV(['Date', 'Metric', 'Value', 'Unit'], rows);
}
function workoutsCSV() {
  const rows = state.exercises.slice().sort((a, b) => a.date.localeCompare(b.date)).map(e =>
    [e.date, e.type, e.name, e.minutes || '', e.sets || '', e.reps || '', e.weight || '', e.caloriesBurned]);
  return toCSV(['Date', 'Type', 'Exercise', 'Minutes', 'Sets', 'Reps', 'Weight', 'Calories Burned'], rows);
}

const r1 = v => Math.round((v || 0) * 10) / 10;
const fmtNum = n => Math.round(n || 0).toLocaleString();
