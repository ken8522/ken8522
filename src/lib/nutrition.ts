import type {
  ActivityLevel,
  DiaryEntry,
  Food,
  MacroGoals,
  Nutrients,
  Profile,
} from './types'

export const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.25,
  'lightly-active': 1.425,
  active: 1.55,
  'very-active': 1.725,
}

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Not Very Active — desk job, little walking',
  'lightly-active': 'Lightly Active — on your feet a good part of the day',
  active: 'Active — walking / manual work most of the day',
  'very-active': 'Very Active — hard physical labour or heavy training',
}

/** Mifflin–St Jeor resting metabolic rate, kcal/day. */
export function bmr(
  sex: Profile['sex'],
  weightKg: number,
  heightCm: number,
  age: number,
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age
  return sex === 'male' ? base + 5 : base - 161
}

export function tdee(profile: Profile, weightKg: number): number {
  const age = new Date().getFullYear() - profile.birthYear
  return bmr(profile.sex, weightKg, profile.heightCm, age) * ACTIVITY_FACTORS[profile.activity]
}

/** One kilogram of body mass ≈ 7700 kcal. */
const KCAL_PER_KG = 7700

/**
 * Daily calorie goal. Deficits are floored at a safe minimum (1200 female /
 * 1500 male) the same way commercial trackers clamp aggressive goals.
 */
export function calorieGoal(profile: Profile, weightKg: number): number {
  if (profile.calorieGoalOverride) return profile.calorieGoalOverride
  const maintenance = tdee(profile, weightKg)
  const dailyDelta = (profile.rateKgPerWeek * KCAL_PER_KG) / 7
  let goal = maintenance
  if (profile.goal === 'lose') goal = maintenance - dailyDelta
  if (profile.goal === 'gain') goal = maintenance + dailyDelta
  const floor = profile.sex === 'female' ? 1200 : 1500
  return Math.round(Math.max(goal, floor) / 10) * 10
}

/** PRO: per-weekday calorie goals (calorie cycling). */
export function calorieGoalForDay(
  profile: Profile,
  weightKg: number,
  weekday: number,
): number {
  const custom = profile.weeklyCalorieGoals
  if (profile.premium && custom && custom[weekday] > 0) return custom[weekday]
  return calorieGoal(profile, weightKg)
}

/** Resolve macro goals to absolute grams for a given calorie budget. */
export function macroTargets(
  goals: MacroGoals,
  calories: number,
): { protein: number; carbs: number; fat: number } {
  if (goals.mode === 'grams') {
    return {
      protein: Math.round(goals.proteinG),
      carbs: Math.round(goals.carbsG),
      fat: Math.round(goals.fatG),
    }
  }
  return {
    protein: Math.round((calories * (goals.proteinPct / 100)) / KCAL_PER_G.protein),
    carbs: Math.round((calories * (goals.carbsPct / 100)) / KCAL_PER_G.carbs),
    fat: Math.round((calories * (goals.fatPct / 100)) / KCAL_PER_G.fat),
  }
}

/** Calories implied by a gram-mode macro split. */
export function caloriesFromMacros(protein: number, carbs: number, fat: number): number {
  return protein * KCAL_PER_G.protein + carbs * KCAL_PER_G.carbs + fat * KCAL_PER_G.fat
}

const NUTRIENT_KEYS: (keyof Nutrients)[] = [
  'calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'addedSugar',
  'satFat', 'polyFat', 'monoFat', 'transFat', 'cholesterol', 'sodium',
  'potassium', 'calcium', 'iron', 'magnesium', 'zinc', 'vitaminA',
  'vitaminC', 'vitaminD', 'vitaminE', 'vitaminK', 'vitaminB12', 'folate',
]

export function emptyNutrients(): Nutrients {
  return { calories: 0, protein: 0, carbs: 0, fat: 0 }
}

export function scaleNutrients(n: Nutrients, factor: number): Nutrients {
  const out = {} as Nutrients
  for (const k of NUTRIENT_KEYS) {
    const v = n[k]
    if (typeof v === 'number') (out[k] as number) = v * factor
  }
  return out
}

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  const out = {} as Nutrients
  for (const k of NUTRIENT_KEYS) {
    const va = a[k]
    const vb = b[k]
    if (typeof va === 'number' || typeof vb === 'number') {
      ;(out[k] as number) = (va ?? 0) + (vb ?? 0)
    }
  }
  out.calories = (a.calories ?? 0) + (b.calories ?? 0)
  out.protein = (a.protein ?? 0) + (b.protein ?? 0)
  out.carbs = (a.carbs ?? 0) + (b.carbs ?? 0)
  out.fat = (a.fat ?? 0) + (b.fat ?? 0)
  return out
}

export function sumNutrients(list: Nutrients[]): Nutrients {
  return list.reduce(addNutrients, emptyNutrients())
}

/** Nutrients contributed by one food at a given serving & quantity. */
export function entryNutrients(
  food: Food,
  quantity: number,
  servingIndex: number,
): Nutrients {
  const serving = food.servings[servingIndex] ?? food.servings[food.defaultServing]
  const base = food.servings[food.defaultServing]?.factor || 1
  const factor = ((serving?.factor ?? 1) / base) * quantity
  return scaleNutrients(food.nutrients, factor)
}

export function diaryEntryNutrients(entry: DiaryEntry): Nutrients {
  return entryNutrients(entry.food, entry.quantity, entry.servingIndex)
}

export function totalFor(entries: DiaryEntry[]): Nutrients {
  return sumNutrients(entries.map(diaryEntryNutrients))
}

/** Percentage of calories coming from each macro, normalised to 100. */
export function macroSplit(n: Nutrients): { protein: number; carbs: number; fat: number } {
  const p = n.protein * KCAL_PER_G.protein
  const c = n.carbs * KCAL_PER_G.carbs
  const f = n.fat * KCAL_PER_G.fat
  const total = p + c + f
  if (total <= 0) return { protein: 0, carbs: 0, fat: 0 }
  return {
    protein: Math.round((p / total) * 100),
    carbs: Math.round((c / total) * 100),
    fat: Math.round((f / total) * 100),
  }
}

/**
 * MET-based cardio burn. kcal = MET × weight(kg) × hours.
 */
export function cardioCalories(met: number, weightKg: number, minutes: number): number {
  return Math.round(met * weightKg * (minutes / 60))
}

/** Strength training burn — treated as a flat ~5 MET session. */
export function strengthCalories(weightKg: number, minutes: number): number {
  return cardioCalories(5, weightKg, minutes)
}

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100
  return weightKg / (m * m)
}

export function bmiCategory(value: number): { label: string; tone: string } {
  if (value < 18.5) return { label: 'Underweight', tone: 'warn' }
  if (value < 25) return { label: 'Healthy', tone: 'good' }
  if (value < 30) return { label: 'Overweight', tone: 'warn' }
  return { label: 'Obese', tone: 'bad' }
}

/**
 * Nutrition score, 0–100. A transparent heuristic over the day's totals:
 * rewards protein & fibre adequacy, penalises saturated fat, added sugar and
 * sodium overshoot. Not a clinical measure — it's a nudge.
 */
export function nutritionScore(
  n: Nutrients,
  targets: { calories: number; protein: number; fiber: number },
): number {
  if (n.calories < 50) return 0
  let score = 50

  const proteinRatio = n.protein / Math.max(targets.protein, 1)
  score += Math.min(proteinRatio, 1.2) * 20

  const fiberRatio = (n.fiber ?? 0) / Math.max(targets.fiber, 1)
  score += Math.min(fiberRatio, 1) * 15

  const satPct = ((n.satFat ?? 0) * KCAL_PER_G.fat) / Math.max(n.calories, 1)
  if (satPct > 0.1) score -= Math.min((satPct - 0.1) * 200, 15)

  const sugarPct = ((n.addedSugar ?? n.sugar ?? 0) * KCAL_PER_G.carbs) / Math.max(n.calories, 1)
  if (sugarPct > 0.1) score -= Math.min((sugarPct - 0.1) * 120, 15)

  const sodium = n.sodium ?? 0
  if (sodium > 2300) score -= Math.min(((sodium - 2300) / 1000) * 10, 12)

  const calRatio = n.calories / Math.max(targets.calories, 1)
  if (calRatio > 1.15) score -= Math.min((calRatio - 1.15) * 60, 15)

  return Math.max(0, Math.min(100, Math.round(score)))
}

export const kg = (lb: number) => lb * 0.45359237
export const lb = (kilo: number) => kilo / 0.45359237
export const cm = (inches: number) => inches * 2.54
export const inch = (centim: number) => centim / 2.54

export function formatWeight(kilos: number, units: Profile['units'], digits = 1): string {
  return units === 'metric'
    ? `${kilos.toFixed(digits)} kg`
    : `${lb(kilos).toFixed(digits)} lb`
}

export function formatLength(centim: number, units: Profile['units']): string {
  if (units === 'metric') return `${centim.toFixed(1)} cm`
  return `${inch(centim).toFixed(1)} in`
}

export function formatHeight(centim: number, units: Profile['units']): string {
  if (units === 'metric') return `${Math.round(centim)} cm`
  const totalIn = inch(centim)
  const ft = Math.floor(totalIn / 12)
  return `${ft}' ${Math.round(totalIn - ft * 12)}"`
}
