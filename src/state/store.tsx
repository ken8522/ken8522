import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
} from 'react'
import type {
  AppState,
  DiaryEntry,
  ExerciseEntry,
  FastingSession,
  Food,
  ISODate,
  MeasurementEntry,
  MealSlot,
  Profile,
  Recipe,
  SavedMeal,
  UUID,
  WeightEntry,
} from '../lib/types'
import { loadState, saveState, uid, defaultState } from '../lib/storage'
import { FOOD_DATABASE as FOODS } from '../data/foods'
import { entryNutrients, scaleNutrients, sumNutrients } from '../lib/nutrition'

export type Action =
  | { type: 'profile/update'; patch: Partial<Profile> }
  | { type: 'diary/add'; date: ISODate; meal: MealSlot; food: Food; quantity: number; servingIndex: number }
  | { type: 'diary/addMany'; date: ISODate; meal: MealSlot; items: Array<{ food: Food; quantity: number; servingIndex: number }> }
  | { type: 'diary/update'; id: UUID; patch: Partial<DiaryEntry> }
  | { type: 'diary/remove'; id: UUID }
  | { type: 'diary/move'; id: UUID; meal: MealSlot; date?: ISODate }
  | { type: 'diary/copyMeal'; from: ISODate; to: ISODate; fromMeal: MealSlot; toMeal: MealSlot }
  | { type: 'food/create'; food: Food }
  | { type: 'food/update'; id: UUID; patch: Partial<Food> }
  | { type: 'food/remove'; id: UUID }
  | { type: 'exercise/add'; entry: Omit<ExerciseEntry, 'id' | 'loggedAt'> }
  | { type: 'exercise/remove'; id: UUID }
  | { type: 'weight/log'; entry: WeightEntry }
  | { type: 'weight/remove'; date: ISODate }
  | { type: 'measurement/log'; entry: MeasurementEntry }
  | { type: 'water/set'; date: ISODate; ml: number }
  | { type: 'water/add'; date: ISODate; ml: number }
  | { type: 'recipe/save'; recipe: Recipe }
  | { type: 'recipe/remove'; id: UUID }
  | { type: 'meal/save'; meal: SavedMeal }
  | { type: 'meal/remove'; id: UUID }
  | { type: 'fasting/start'; targetHours: number }
  | { type: 'fasting/stop' }
  | { type: 'fasting/remove'; id: UUID }
  | { type: 'day/complete'; date: ISODate }
  | { type: 'day/note'; date: ISODate; note: string }
  | { type: 'state/replace'; state: AppState }
  | { type: 'state/reset' }

const MAX_RECENT = 40

function touchFood(state: AppState, foodId: UUID): Pick<AppState, 'recentFoodIds' | 'frequentFoodIds'> {
  const recent = [foodId, ...state.recentFoodIds.filter((f) => f !== foodId)].slice(0, MAX_RECENT)
  // Frequency ranking is derived from the diary at read time; we keep a small
  // hot-list here so the "Frequent" tab stays instant on large diaries.
  const counts = new Map<UUID, number>()
  for (const e of state.diary) counts.set(e.foodId, (counts.get(e.foodId) ?? 0) + 1)
  counts.set(foodId, (counts.get(foodId) ?? 0) + 1)
  const frequent = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_RECENT)
    .map(([id]) => id)
  return { recentFoodIds: recent, frequentFoodIds: frequent }
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'profile/update':
      return { ...state, profile: { ...state.profile, ...action.patch } }

    case 'diary/add': {
      const entry: DiaryEntry = {
        id: uid(),
        date: action.date,
        meal: action.meal,
        foodId: action.food.id,
        food: action.food,
        quantity: action.quantity,
        servingIndex: action.servingIndex,
        loggedAt: Date.now(),
      }
      return { ...state, diary: [...state.diary, entry], ...touchFood(state, action.food.id) }
    }

    case 'diary/addMany': {
      const now = Date.now()
      const entries: DiaryEntry[] = action.items.map((it, i) => ({
        id: uid(),
        date: action.date,
        meal: action.meal,
        foodId: it.food.id,
        food: it.food,
        quantity: it.quantity,
        servingIndex: it.servingIndex,
        loggedAt: now + i,
      }))
      const last = action.items.at(-1)
      return {
        ...state,
        diary: [...state.diary, ...entries],
        ...(last ? touchFood(state, last.food.id) : {}),
      }
    }

    case 'diary/update':
      return {
        ...state,
        diary: state.diary.map((e) => (e.id === action.id ? { ...e, ...action.patch } : e)),
      }

    case 'diary/remove':
      return { ...state, diary: state.diary.filter((e) => e.id !== action.id) }

    case 'diary/move':
      return {
        ...state,
        diary: state.diary.map((e) =>
          e.id === action.id ? { ...e, meal: action.meal, date: action.date ?? e.date } : e,
        ),
      }

    case 'diary/copyMeal': {
      const source = state.diary.filter((e) => e.date === action.from && e.meal === action.fromMeal)
      const now = Date.now()
      const copies: DiaryEntry[] = source.map((e, i) => ({
        ...e,
        id: uid(),
        date: action.to,
        meal: action.toMeal,
        loggedAt: now + i,
      }))
      return { ...state, diary: [...state.diary, ...copies] }
    }

    case 'food/create':
      return { ...state, customFoods: [action.food, ...state.customFoods] }

    case 'food/update':
      return {
        ...state,
        customFoods: state.customFoods.map((f) =>
          f.id === action.id ? { ...f, ...action.patch } : f,
        ),
      }

    case 'food/remove':
      return { ...state, customFoods: state.customFoods.filter((f) => f.id !== action.id) }

    case 'exercise/add':
      return {
        ...state,
        exercises: [...state.exercises, { ...action.entry, id: uid(), loggedAt: Date.now() }],
      }

    case 'exercise/remove':
      return { ...state, exercises: state.exercises.filter((e) => e.id !== action.id) }

    case 'weight/log': {
      const rest = state.weights.filter((w) => w.date !== action.entry.date)
      return {
        ...state,
        weights: [...rest, action.entry].sort((a, b) => a.date.localeCompare(b.date)),
      }
    }

    case 'weight/remove':
      return { ...state, weights: state.weights.filter((w) => w.date !== action.date) }

    case 'measurement/log': {
      const rest = state.measurements.filter(
        (m) => !(m.date === action.entry.date && m.key === action.entry.key),
      )
      return {
        ...state,
        measurements: [...rest, action.entry].sort((a, b) => a.date.localeCompare(b.date)),
      }
    }

    case 'water/set': {
      const rest = state.water.filter((w) => w.date !== action.date)
      return { ...state, water: [...rest, { date: action.date, ml: Math.max(0, action.ml) }] }
    }

    case 'water/add': {
      const current = state.water.find((w) => w.date === action.date)?.ml ?? 0
      const rest = state.water.filter((w) => w.date !== action.date)
      return {
        ...state,
        water: [...rest, { date: action.date, ml: Math.max(0, current + action.ml) }],
      }
    }

    case 'recipe/save': {
      const rest = state.recipes.filter((r) => r.id !== action.recipe.id)
      return { ...state, recipes: [action.recipe, ...rest] }
    }

    case 'recipe/remove':
      return { ...state, recipes: state.recipes.filter((r) => r.id !== action.id) }

    case 'meal/save': {
      const rest = state.savedMeals.filter((m) => m.id !== action.meal.id)
      return { ...state, savedMeals: [action.meal, ...rest] }
    }

    case 'meal/remove':
      return { ...state, savedMeals: state.savedMeals.filter((m) => m.id !== action.id) }

    case 'fasting/start': {
      // Close any session left running before opening a new one.
      const closed = state.fasting.map((f) => (f.endedAt ? f : { ...f, endedAt: Date.now() }))
      const session: FastingSession = {
        id: uid(),
        startedAt: Date.now(),
        targetHours: action.targetHours,
      }
      return { ...state, fasting: [...closed, session] }
    }

    case 'fasting/stop':
      return {
        ...state,
        fasting: state.fasting.map((f) => (f.endedAt ? f : { ...f, endedAt: Date.now() })),
      }

    case 'fasting/remove':
      return { ...state, fasting: state.fasting.filter((f) => f.id !== action.id) }

    case 'day/complete': {
      const done = state.completedDays.includes(action.date)
      return {
        ...state,
        completedDays: done
          ? state.completedDays.filter((d) => d !== action.date)
          : [...state.completedDays, action.date].sort(),
      }
    }

    case 'day/note':
      return { ...state, notes: { ...state.notes, [action.date]: action.note } }

    case 'state/replace':
      return action.state

    case 'state/reset':
      return defaultState()

    default:
      return state
  }
}

interface StoreValue {
  state: AppState
  dispatch: Dispatch<Action>
  /** All foods searchable from the UI: seeded DB + custom + recipe-backed. */
  allFoods: Food[]
}

const StoreContext = createContext<StoreValue | null>(null)

export function StoreProvider({ children, seed }: { children: ReactNode; seed?: AppState }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => seed ?? loadState())

  useEffect(() => {
    saveState(state)
  }, [state])

  const recipeFoods = useMemo<Food[]>(
    () =>
      state.recipes.map((r) => {
        const total = sumNutrients(
          r.ingredients.map((ing) => entryNutrients(ing.food, ing.quantity, ing.servingIndex)),
        )
        const per = scaleNutrients(total, 1 / Math.max(r.servings, 1))
        return {
          id: `recipe-${r.id}`,
          name: r.name,
          brand: 'My Recipe',
          nutrients: per,
          servings: [
            { label: '1 serving', factor: 1 },
            { label: '1/2 serving', factor: 0.5 },
            { label: 'Whole recipe', factor: r.servings },
          ],
          defaultServing: 0,
          source: 'recipe' as const,
          recipeId: r.id,
          category: 'My Recipes',
        }
      }),
    [state.recipes],
  )

  const allFoods = useMemo(
    () => [...state.customFoods, ...recipeFoods, ...FOODS],
    [state.customFoods, recipeFoods],
  )

  const value = useMemo(() => ({ state, dispatch, allFoods }), [state, allFoods])
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>')
  return ctx
}

export function useProfile(): Profile {
  return useStore().state.profile
}

/** Most recent logged weight, falling back to the profile start weight. */
export function useCurrentWeight(): number {
  const { state } = useStore()
  return state.weights.at(-1)?.weightKg ?? state.profile.startWeightKg
}
