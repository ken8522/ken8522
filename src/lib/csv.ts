import type { AppState } from './types'
import { diaryEntryNutrients } from './nutrition'
import { formatTime } from './date'

function escape(value: unknown): string {
  const s = value == null ? '' : String(value)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function toCSV(headers: string[], rows: unknown[][]): string {
  return [headers, ...rows].map((r) => r.map(escape).join(',')).join('\n')
}

const r1 = (v: number | undefined) => (v == null ? '' : Math.round(v * 10) / 10)

/** PRO data export — the food diary, one row per logged entry. */
export function diaryCSV(state: AppState): string {
  const rows = [...state.diary]
    .sort((a, b) => a.date.localeCompare(b.date) || a.loggedAt - b.loggedAt)
    .map((e) => {
      const n = diaryEntryNutrients(e)
      return [
        e.date,
        formatTime(e.loggedAt),
        e.meal,
        e.food.name,
        e.food.brand ?? '',
        e.quantity,
        e.food.servings[e.servingIndex]?.label ?? '',
        Math.round(n.calories),
        r1(n.protein),
        r1(n.carbs),
        r1(n.fat),
        r1(n.fiber),
        r1(n.sugar),
        r1(n.satFat),
        r1(n.sodium),
        r1(n.cholesterol),
        r1(n.potassium),
      ]
    })

  return toCSV(
    [
      'Date', 'Time', 'Meal', 'Food', 'Brand', 'Quantity', 'Serving',
      'Calories', 'Protein (g)', 'Carbs (g)', 'Fat (g)', 'Fibre (g)',
      'Sugar (g)', 'Sat Fat (g)', 'Sodium (mg)', 'Cholesterol (mg)', 'Potassium (mg)',
    ],
    rows,
  )
}

export function measurementsCSV(state: AppState): string {
  const weights = state.weights.map((w) => [w.date, 'weight', w.weightKg, 'kg', w.note ?? ''])
  const bodyFat = state.weights
    .filter((w) => w.bodyFatPct != null)
    .map((w) => [w.date, 'body fat', w.bodyFatPct, '%', ''])
  const measures = state.measurements.map((m) => [m.date, m.key, m.cm, 'cm', ''])
  const rows = [...weights, ...bodyFat, ...measures].sort((a, b) =>
    String(a[0]).localeCompare(String(b[0])),
  )
  return toCSV(['Date', 'Metric', 'Value', 'Unit', 'Note'], rows)
}

export function exerciseCSV(state: AppState): string {
  const rows = [...state.exercises]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => [
      e.date,
      e.type,
      e.name,
      e.minutes ?? '',
      e.sets ?? '',
      e.reps ?? '',
      e.weight ?? '',
      e.caloriesBurned,
    ])
  return toCSV(
    ['Date', 'Type', 'Exercise', 'Minutes', 'Sets', 'Reps', 'Weight (kg)', 'Calories burned'],
    rows,
  )
}
