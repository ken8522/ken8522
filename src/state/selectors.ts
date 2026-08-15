import type {
  AppState,
  DiaryEntry,
  ExerciseEntry,
  ISODate,
  MealSlot,
  Nutrients,
  Profile,
} from '../lib/types'
import { MEAL_SLOTS } from '../lib/types'
import {
  calorieGoalForDay,
  diaryEntryNutrients,
  emptyNutrients,
  macroTargets,
  nutritionScore,
  sumNutrients,
} from '../lib/nutrition'
import { addDays, today, weekdayOf } from '../lib/date'

export interface DaySummary {
  date: ISODate
  entries: DiaryEntry[]
  byMeal: Record<MealSlot, DiaryEntry[]>
  mealTotals: Record<MealSlot, Nutrients>
  totals: Nutrients
  exercises: ExerciseEntry[]
  exerciseCalories: number
  /** Base goal before any exercise adjustment. */
  baseGoal: number
  /** Goal actually shown to the user (base + exercise when net mode is on). */
  goal: number
  remaining: number
  macroTargets: { protein: number; carbs: number; fat: number }
  waterMl: number
  score: number
  complete: boolean
  /** True once anything at all was logged for the day. */
  logged: boolean
}

export function entriesFor(state: AppState, date: ISODate): DiaryEntry[] {
  return state.diary.filter((e) => e.date === date).sort((a, b) => a.loggedAt - b.loggedAt)
}

export function daySummary(
  state: AppState,
  date: ISODate,
  weightKg: number,
): DaySummary {
  const profile = state.profile
  const entries = entriesFor(state, date)

  const byMeal = Object.fromEntries(
    MEAL_SLOTS.map((m) => [m, entries.filter((e) => e.meal === m)]),
  ) as Record<MealSlot, DiaryEntry[]>

  const mealTotals = Object.fromEntries(
    MEAL_SLOTS.map((m) => [m, sumNutrients(byMeal[m].map(diaryEntryNutrients))]),
  ) as Record<MealSlot, Nutrients>

  const totals = entries.length
    ? sumNutrients(entries.map(diaryEntryNutrients))
    : emptyNutrients()

  const exercises = state.exercises.filter((e) => e.date === date)
  const exerciseCalories = exercises.reduce((s, e) => s + e.caloriesBurned, 0)

  const baseGoal = calorieGoalForDay(profile, weightKg, weekdayOf(date))
  const goal = profile.exerciseAdjustsGoal ? baseGoal + exerciseCalories : baseGoal
  const targets = macroTargets(profile.macroGoals, baseGoal)
  const waterMl = state.water.find((w) => w.date === date)?.ml ?? 0

  return {
    date,
    entries,
    byMeal,
    mealTotals,
    totals,
    exercises,
    exerciseCalories,
    baseGoal,
    goal,
    remaining: Math.round(goal - totals.calories),
    macroTargets: targets,
    waterMl,
    score: nutritionScore(totals, {
      calories: baseGoal,
      protein: targets.protein,
      fiber: profile.nutrientGoals.fiber,
    }),
    complete: state.completedDays.includes(date),
    logged: entries.length > 0 || exercises.length > 0 || waterMl > 0,
  }
}

/** PRO: calorie budget allocated to a meal, from the percentage split. */
export function mealCalorieGoal(profile: Profile, meal: MealSlot, dayGoal: number): number {
  const pct = profile.mealGoals[meal] ?? 0
  return Math.round((dayGoal * pct) / 100)
}

/** Consecutive days ending today (or yesterday) marked complete. */
export function currentStreak(state: AppState): number {
  const done = new Set(state.completedDays)
  const start = done.has(today()) ? today() : addDays(today(), -1)
  let streak = 0
  let cursor = start
  while (done.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function longestStreak(state: AppState): number {
  const sorted = [...state.completedDays].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

/** Simple moving average over a sparse date-keyed series. */
export function movingAverage(values: Array<number | null>, window: number): Array<number | null> {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1).filter((v): v is number => v != null)
    if (!slice.length) return null
    return slice.reduce((a, b) => a + b, 0) / slice.length
  })
}

/** Weight on a date, linearly interpolated between the nearest logs. */
export function weightSeries(state: AppState, dates: ISODate[]): Array<number | null> {
  const map = new Map(state.weights.map((w) => [w.date, w.weightKg]))
  return dates.map((d) => map.get(d) ?? null)
}

export interface NutrientRow {
  key: keyof Nutrients
  label: string
  unit: string
  goal?: number
  /** Goals that are ceilings rather than targets (sodium, sat fat …). */
  limit?: boolean
}

export const NUTRIENT_ROWS: NutrientRow[] = [
  { key: 'calories', label: 'Calories', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Carbohydrates', unit: 'g' },
  { key: 'fiber', label: 'Fibre', unit: 'g' },
  { key: 'sugar', label: 'Sugar', unit: 'g', limit: true },
  { key: 'fat', label: 'Fat', unit: 'g' },
  { key: 'satFat', label: 'Saturated Fat', unit: 'g', limit: true },
  { key: 'transFat', label: 'Trans Fat', unit: 'g', limit: true },
  { key: 'cholesterol', label: 'Cholesterol', unit: 'mg', limit: true },
  { key: 'sodium', label: 'Sodium', unit: 'mg', limit: true },
  { key: 'potassium', label: 'Potassium', unit: 'mg' },
  { key: 'calcium', label: 'Calcium', unit: 'mg' },
  { key: 'iron', label: 'Iron', unit: 'mg' },
  { key: 'vitaminA', label: 'Vitamin A', unit: 'µg' },
  { key: 'vitaminC', label: 'Vitamin C', unit: 'mg' },
  { key: 'vitaminD', label: 'Vitamin D', unit: 'µg' },
]

export function goalForNutrient(profile: Profile, key: keyof Nutrients, dayGoal: number): number | undefined {
  const g = profile.nutrientGoals
  const targets = macroTargets(profile.macroGoals, dayGoal)
  switch (key) {
    case 'calories': return dayGoal
    case 'protein': return targets.protein
    case 'carbs': return targets.carbs
    case 'fat': return targets.fat
    case 'fiber': return g.fiber
    case 'sugar': return g.sugar
    case 'satFat': return g.satFat
    case 'sodium': return g.sodium
    case 'cholesterol': return g.cholesterol
    case 'potassium': return g.potassium
    case 'calcium': return g.calcium
    case 'iron': return g.iron
    case 'vitaminC': return g.vitaminC
    case 'vitaminA': return g.vitaminA
    case 'vitaminD': return g.vitaminD
    default: return undefined
  }
}
