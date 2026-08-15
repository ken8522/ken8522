import type { AppState, Profile } from './types'

const KEY = 'nutritrack-pro/v1'

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function defaultProfile(): Profile {
  return {
    name: '',
    sex: 'female',
    birthYear: new Date().getFullYear() - 30,
    heightCm: 170,
    startWeightKg: 75,
    goalWeightKg: 68,
    activity: 'lightly-active',
    goal: 'lose',
    rateKgPerWeek: 0.5,
    units: 'metric',
    macroGoals: {
      mode: 'percent',
      proteinPct: 30,
      carbsPct: 40,
      fatPct: 30,
      proteinG: 150,
      carbsG: 200,
      fatG: 67,
    },
    mealGoals: { breakfast: 25, lunch: 30, dinner: 35, snacks: 10 },
    nutrientGoals: {
      fiber: 28,
      sugar: 45,
      satFat: 20,
      sodium: 2300,
      cholesterol: 300,
      potassium: 3500,
      calcium: 1000,
      iron: 18,
      vitaminC: 90,
      vitaminA: 900,
      vitaminD: 20,
    },
    waterGoalMl: 2500,
    exerciseAdjustsGoal: true,
    fastingTargetHours: 16,
    premium: true,
    createdAt: Date.now(),
    onboarded: false,
  }
}

export function defaultState(): AppState {
  return {
    profile: defaultProfile(),
    customFoods: [],
    recentFoodIds: [],
    frequentFoodIds: [],
    diary: [],
    exercises: [],
    weights: [],
    measurements: [],
    water: [],
    recipes: [],
    savedMeals: [],
    fasting: [],
    completedDays: [],
    notes: {},
  }
}

/** Merge persisted data over defaults so new fields appear on old saves. */
function hydrate(raw: unknown): AppState {
  const base = defaultState()
  if (!raw || typeof raw !== 'object') return base
  const saved = raw as Partial<AppState>
  return {
    ...base,
    ...saved,
    profile: {
      ...base.profile,
      ...(saved.profile ?? {}),
      macroGoals: { ...base.profile.macroGoals, ...(saved.profile?.macroGoals ?? {}) },
      mealGoals: { ...base.profile.mealGoals, ...(saved.profile?.mealGoals ?? {}) },
      nutrientGoals: {
        ...base.profile.nutrientGoals,
        ...(saved.profile?.nutrientGoals ?? {}),
      },
    },
    notes: { ...base.notes, ...(saved.notes ?? {}) },
  }
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultState()
    return hydrate(JSON.parse(raw))
  } catch {
    return defaultState()
  }
}

let writeTimer: ReturnType<typeof setTimeout> | undefined

/** Debounced so rapid edits (sliders, typing) don't thrash localStorage. */
export function saveState(state: AppState): void {
  clearTimeout(writeTimer)
  writeTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      // Quota exceeded or storage disabled — the app keeps working in memory.
    }
  }, 250)
}

export function clearState(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* no-op */
  }
}

export function exportJSON(state: AppState): string {
  return JSON.stringify({ app: 'NutriTrack Pro', version: 1, exportedAt: new Date().toISOString(), data: state }, null, 2)
}

export function importJSON(text: string): AppState {
  const parsed = JSON.parse(text)
  return hydrate(parsed?.data ?? parsed)
}

export function download(filename: string, contents: string, mime = 'text/plain'): void {
  const blob = new Blob([contents], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
