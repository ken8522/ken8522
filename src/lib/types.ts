/** Core domain model for NutriTrack Pro. */

export type ISODate = string // 'YYYY-MM-DD'
export type UUID = string

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snacks'
export const MEAL_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snacks']
export const MEAL_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snacks: 'Snacks',
}

/**
 * Full nutrient vector. All values are per the food's `servings[i]` reference
 * amount. Micronutrients are optional — most user-created foods omit them.
 */
export interface Nutrients {
  calories: number
  protein: number // g
  carbs: number // g
  fat: number // g
  // Carb breakdown
  fiber?: number // g
  sugar?: number // g
  addedSugar?: number // g
  // Fat breakdown
  satFat?: number // g
  polyFat?: number // g
  monoFat?: number // g
  transFat?: number // g
  cholesterol?: number // mg
  // Minerals & vitamins
  sodium?: number // mg
  potassium?: number // mg
  calcium?: number // mg
  iron?: number // mg
  magnesium?: number // mg
  zinc?: number // mg
  vitaminA?: number // µg RAE
  vitaminC?: number // mg
  vitaminD?: number // µg
  vitaminE?: number // mg
  vitaminK?: number // µg
  vitaminB12?: number // µg
  folate?: number // µg
}

export const MACRO_KEYS = ['protein', 'carbs', 'fat'] as const
export type MacroKey = (typeof MACRO_KEYS)[number]

export interface ServingSize {
  /** e.g. "1 cup, chopped", "100 g", "1 medium (118 g)" */
  label: string
  /** Weight in grams this serving represents, when known. */
  grams?: number
  /** Multiplier applied to the food's base (per-100g or per-serving) nutrients. */
  factor: number
}

export type FoodSource = 'database' | 'custom' | 'recipe' | 'quick-add'

export interface Food {
  id: UUID
  name: string
  brand?: string
  /** Nutrients for `servings[defaultServing]` at quantity 1. */
  nutrients: Nutrients
  servings: ServingSize[]
  defaultServing: number
  /** Verified against a lab-analysed reference (PRO badge in search). */
  verified?: boolean
  source: FoodSource
  barcode?: string
  category?: string
  /** For recipe-backed foods, links to the Recipe record. */
  recipeId?: UUID
  createdAt?: number
}

export interface DiaryEntry {
  id: UUID
  date: ISODate
  meal: MealSlot
  foodId: UUID
  /** Snapshot so edits to a custom food don't rewrite history. */
  food: Food
  quantity: number
  servingIndex: number
  /** Epoch ms — powers the PRO "food timestamps" feature. */
  loggedAt: number
}

export interface RecipeIngredient {
  id: UUID
  foodId: UUID
  food: Food
  quantity: number
  servingIndex: number
}

export interface Recipe {
  id: UUID
  name: string
  servings: number
  ingredients: RecipeIngredient[]
  directions?: string
  sourceUrl?: string
  createdAt: number
}

/** A saved group of foods that can be logged in one tap. */
export interface SavedMeal {
  id: UUID
  name: string
  items: Array<{ food: Food; quantity: number; servingIndex: number }>
  createdAt: number
}

export type ExerciseType = 'cardio' | 'strength'

export interface ExerciseDef {
  id: UUID
  name: string
  type: ExerciseType
  /** Metabolic equivalent — kcal/kg/hour. Cardio only. */
  met?: number
  category?: string
}

export interface ExerciseEntry {
  id: UUID
  date: ISODate
  type: ExerciseType
  name: string
  /** Cardio */
  minutes?: number
  caloriesBurned: number
  /** Strength */
  sets?: number
  reps?: number
  weight?: number
  loggedAt: number
}

export interface WeightEntry {
  date: ISODate
  weightKg: number
  bodyFatPct?: number
  note?: string
}

export type MeasurementKey =
  | 'neck'
  | 'chest'
  | 'waist'
  | 'hips'
  | 'thigh'
  | 'arm'
  | 'calf'

export interface MeasurementEntry {
  date: ISODate
  key: MeasurementKey
  cm: number
}

export interface WaterLog {
  date: ISODate
  /** millilitres */
  ml: number
}

export interface FastingSession {
  id: UUID
  startedAt: number
  endedAt?: number
  /** Target duration in hours (16, 18, 20, 24 …). */
  targetHours: number
}

export type Sex = 'male' | 'female'
export type ActivityLevel =
  | 'sedentary'
  | 'lightly-active'
  | 'active'
  | 'very-active'
export type GoalDirection = 'lose' | 'maintain' | 'gain'
export type Units = 'metric' | 'imperial'

export interface MacroGoals {
  /** 'percent' splits the calorie goal; 'grams' pins absolute gram targets (PRO). */
  mode: 'percent' | 'grams'
  proteinPct: number
  carbsPct: number
  fatPct: number
  proteinG: number
  carbsG: number
  fatG: number
}

/** PRO: distribute the daily calorie budget across meals. */
export type MealGoals = Record<MealSlot, number>

export interface NutrientGoals {
  fiber: number
  sugar: number
  satFat: number
  sodium: number
  cholesterol: number
  potassium: number
  calcium: number
  iron: number
  vitaminC: number
  vitaminA: number
  vitaminD: number
}

export interface Profile {
  name: string
  sex: Sex
  birthYear: number
  heightCm: number
  startWeightKg: number
  goalWeightKg: number
  activity: ActivityLevel
  goal: GoalDirection
  /** kg per week, magnitude only (0.25 / 0.5 / 0.75 / 1.0). */
  rateKgPerWeek: number
  units: Units
  /** Manual override of the computed calorie goal. */
  calorieGoalOverride?: number
  /** PRO: independent calorie goals per weekday (0 = Sunday). */
  weeklyCalorieGoals?: number[]
  macroGoals: MacroGoals
  mealGoals: MealGoals
  nutrientGoals: NutrientGoals
  waterGoalMl: number
  /** Net-calorie mode adds exercise burn back to the day's budget. */
  exerciseAdjustsGoal: boolean
  fastingTargetHours: number
  premium: boolean
  createdAt: number
  onboarded: boolean
}

export interface AppState {
  profile: Profile
  customFoods: Food[]
  recentFoodIds: UUID[]
  frequentFoodIds: UUID[]
  diary: DiaryEntry[]
  exercises: ExerciseEntry[]
  weights: WeightEntry[]
  measurements: MeasurementEntry[]
  water: WaterLog[]
  recipes: Recipe[]
  savedMeals: SavedMeal[]
  fasting: FastingSession[]
  /** Dates the user marked "complete" — drives the streak counter. */
  completedDays: ISODate[]
  notes: Record<ISODate, string>
}
