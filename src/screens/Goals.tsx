import { useMemo, useState } from 'react'
import type { Nav } from '../App'
import { useCurrentWeight, useStore } from '../state/store'
import {
  ACTIVITY_LABELS,
  KCAL_PER_G,
  calorieGoal,
  caloriesFromMacros,
  macroTargets,
  tdee,
} from '../lib/nutrition'
import type { ActivityLevel, GoalDirection, MealSlot, Profile } from '../lib/types'
import { MEAL_LABELS, MEAL_SLOTS } from '../lib/types'
import { DAYS_SHORT } from '../lib/date'
import {
  Badge,
  Bar,
  Button,
  Card,
  Field,
  Input,
  ProBadge,
  Segmented,
  Select,
  SettingRow,
  Switch,
  useToast,
} from '../components/ui'
import { Donut } from '../components/charts'

export default function Goals({ nav }: { nav: Nav }) {
  const { state, dispatch } = useStore()
  const weight = useCurrentWeight()
  const toast = useToast()
  const { profile } = state
  const pro = profile.premium

  const [override, setOverride] = useState(String(profile.calorieGoalOverride ?? ''))

  const maintenance = Math.round(tdee(profile, weight))
  const goal = calorieGoal(profile, weight)
  const macros = macroTargets(profile.macroGoals, goal)
  const macroCalories = caloriesFromMacros(macros.protein, macros.carbs, macros.fat)

  const patch = (v: Partial<Profile>) => dispatch({ type: 'profile/update', patch: v })

  const mealTotal = MEAL_SLOTS.reduce((s, m) => s + profile.mealGoals[m], 0)

  const setMacroPct = (key: 'proteinPct' | 'carbsPct' | 'fatPct', value: number) => {
    const g = { ...profile.macroGoals, [key]: value }
    patch({ macroGoals: g })
  }

  const percentTotal =
    profile.macroGoals.proteinPct + profile.macroGoals.carbsPct + profile.macroGoals.fatPct

  const weekly = useMemo(
    () => profile.weeklyCalorieGoals ?? Array(7).fill(0),
    [profile.weeklyCalorieGoals],
  )

  return (
    <div className="stack stack--lg">
      {/* ── Summary ────────────────────────────────────────────────────── */}
      <Card title="Your daily plan" icon="target">
        <div className="row" style={{ gap: 20, flexWrap: 'wrap' }}>
          <Donut
            size={140}
            slices={[
              { label: 'Carbs', value: macros.carbs * KCAL_PER_G.carbs, color: 'var(--carbs)' },
              { label: 'Fat', value: macros.fat * KCAL_PER_G.fat, color: 'var(--fat)' },
              { label: 'Protein', value: macros.protein * KCAL_PER_G.protein, color: 'var(--protein)' },
            ]}
            center={
              <>
                <div className="num" style={{ fontSize: 25, fontWeight: 800 }}>{goal}</div>
                <div className="tiny faint">cal / day</div>
              </>
            }
          />
          <div className="stack stack--sm" style={{ flex: 1, minWidth: 180 }}>
            <Line label="Maintenance (TDEE)" value={`${maintenance} cal`} />
            <Line
              label={profile.goal === 'lose' ? 'Deficit' : profile.goal === 'gain' ? 'Surplus' : 'Adjustment'}
              value={`${goal - maintenance > 0 ? '+' : ''}${goal - maintenance} cal`}
            />
            <div className="divider" />
            <Line label="Protein" value={`${macros.protein} g`} color="var(--protein)" />
            <Line label="Carbs" value={`${macros.carbs} g`} color="var(--carbs)" />
            <Line label="Fat" value={`${macros.fat} g`} color="var(--fat)" />
            {Math.abs(macroCalories - goal) > 25 && (
              <div className="tiny warn">
                Macros total {Math.round(macroCalories)} cal — {macroCalories > goal ? 'above' : 'below'} the
                calorie goal.
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* ── Weight goal ────────────────────────────────────────────────── */}
      <Card title="Weight goal" icon="scale">
        <div className="stack">
          <Field label="I want to">
            <Segmented
              block
              value={profile.goal}
              onChange={(g: GoalDirection) => patch({ goal: g })}
              options={[
                { value: 'lose', label: 'Lose' },
                { value: 'maintain', label: 'Maintain' },
                { value: 'gain', label: 'Gain' },
              ]}
            />
          </Field>

          {profile.goal !== 'maintain' && (
            <Field label="Weekly rate">
              <Select
                value={profile.rateKgPerWeek}
                onChange={(e) => patch({ rateKgPerWeek: Number(e.target.value) })}
              >
                {[0.25, 0.5, 0.75, 1].map((r) => (
                  <option key={r} value={r}>
                    {profile.units === 'metric' ? `${r} kg` : `${(r / 0.45359237).toFixed(1)} lb`} per week
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <Field label="Activity level" hint={ACTIVITY_LABELS[profile.activity].split(' — ')[1]}>
            <Select
              value={profile.activity}
              onChange={(e) => patch({ activity: e.target.value as ActivityLevel })}
            >
              {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((a) => (
                <option key={a} value={a}>
                  {ACTIVITY_LABELS[a].split(' — ')[0]}
                </option>
              ))}
            </Select>
          </Field>

          <SettingRow
            title="Add exercise calories back"
            desc="Net-calorie mode: your budget grows when you train."
          >
            <Switch
              checked={profile.exerciseAdjustsGoal}
              onChange={(v) => patch({ exerciseAdjustsGoal: v })}
              label="Add exercise calories back"
            />
          </SettingRow>

          <Field
            label="Custom calorie goal"
            hint="Overrides the calculated goal. Leave blank to use the formula."
          >
            <div className="row" style={{ gap: 8 }}>
              <Input
                type="number"
                inputMode="numeric"
                value={override}
                placeholder={String(goal)}
                onChange={(e) => setOverride(e.target.value)}
              />
              <Button
                onClick={() => {
                  const v = Number(override)
                  patch({ calorieGoalOverride: v > 0 ? v : undefined })
                  toast(v > 0 ? 'Custom goal saved' : 'Back to the calculated goal')
                }}
              >
                Apply
              </Button>
            </div>
          </Field>
        </div>
      </Card>

      {/* ── Macros ─────────────────────────────────────────────────────── */}
      <Card
        title={
          <span className="row" style={{ gap: 7 }}>
            Macronutrients {profile.macroGoals.mode === 'grams' && <ProBadge />}
          </span>
        }
        icon="chart"
      >
        <div className="stack">
          <Segmented
            block
            value={profile.macroGoals.mode}
            onChange={(mode) => {
              if (mode === 'grams' && !pro) {
                toast('Gram goals are a Premium feature')
                return
              }
              // Seed gram values from the current percentage split so the
              // switch doesn't wipe the user's plan.
              patch({
                macroGoals:
                  mode === 'grams'
                    ? { ...profile.macroGoals, mode, proteinG: macros.protein, carbsG: macros.carbs, fatG: macros.fat }
                    : { ...profile.macroGoals, mode },
              })
            }}
            options={[
              { value: 'percent', label: 'By percentage' },
              { value: 'grams', label: 'By gram (PRO)' },
            ]}
          />

          {profile.macroGoals.mode === 'percent' ? (
            <>
              {(
                [
                  ['proteinPct', 'Protein', 'var(--protein)', macros.protein],
                  ['carbsPct', 'Carbs', 'var(--carbs)', macros.carbs],
                  ['fatPct', 'Fat', 'var(--fat)', macros.fat],
                ] as const
              ).map(([key, label, color, grams]) => (
                <div key={key} className="stack stack--sm">
                  <div className="row row--between">
                    <span className="small" style={{ fontWeight: 650 }}>
                      <span className="dot" style={{ display: 'inline-block', background: color, marginRight: 7 }} />
                      {label}
                    </span>
                    <span className="small num muted">
                      {profile.macroGoals[key]}% · {grams} g
                    </span>
                  </div>
                  <input
                    className="range"
                    type="range"
                    min={5}
                    max={70}
                    step={5}
                    value={profile.macroGoals[key]}
                    aria-label={`${label} percentage`}
                    onChange={(e) => setMacroPct(key, Number(e.target.value))}
                  />
                </div>
              ))}
              <div className="row row--between">
                <span className="small muted">Total</span>
                <Badge tone={percentTotal === 100 ? 'good' : 'bad'}>{percentTotal}%</Badge>
              </div>
              {percentTotal !== 100 && (
                <Button
                  size="sm"
                  onClick={() => {
                    const f = 100 / percentTotal
                    patch({
                      macroGoals: {
                        ...profile.macroGoals,
                        proteinPct: Math.round(profile.macroGoals.proteinPct * f),
                        carbsPct: Math.round(profile.macroGoals.carbsPct * f),
                        fatPct:
                          100 -
                          Math.round(profile.macroGoals.proteinPct * f) -
                          Math.round(profile.macroGoals.carbsPct * f),
                      },
                    })
                  }}
                >
                  Normalise to 100%
                </Button>
              )}
            </>
          ) : (
            <div className="grid grid--3">
              {(
                [
                  ['proteinG', 'Protein (g)'],
                  ['carbsG', 'Carbs (g)'],
                  ['fatG', 'Fat (g)'],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={label}>
                  <Input
                    type="number"
                    inputMode="numeric"
                    value={Math.round(profile.macroGoals[key])}
                    onChange={(e) =>
                      patch({ macroGoals: { ...profile.macroGoals, [key]: Number(e.target.value) } })
                    }
                  />
                </Field>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* ── Per-meal goals (PRO) ───────────────────────────────────────── */}
      <Card
        title={
          <span className="row" style={{ gap: 7 }}>
            Calories by meal <ProBadge />
          </span>
        }
        icon="plate"
      >
        {!pro ? (
          <div className="stack stack--sm">
            <div className="small muted">
              Split your daily budget across meals so the diary tells you when a meal is running hot.
            </div>
            <Button variant="primary" onClick={() => patch({ premium: true })}>
              Unlock Premium
            </Button>
          </div>
        ) : (
          <div className="stack">
            {MEAL_SLOTS.map((meal) => (
              <div key={meal} className="stack stack--sm">
                <div className="row row--between">
                  <span className="small" style={{ fontWeight: 650 }}>{MEAL_LABELS[meal]}</span>
                  <span className="small num muted">
                    {profile.mealGoals[meal]}% · {Math.round((goal * profile.mealGoals[meal]) / 100)} cal
                  </span>
                </div>
                <input
                  className="range"
                  type="range"
                  min={0}
                  max={70}
                  step={5}
                  value={profile.mealGoals[meal]}
                  aria-label={`${MEAL_LABELS[meal]} percentage`}
                  onChange={(e) =>
                    patch({
                      mealGoals: { ...profile.mealGoals, [meal as MealSlot]: Number(e.target.value) },
                    })
                  }
                />
              </div>
            ))}
            <div className="row row--between">
              <span className="small muted">Total</span>
              <Badge tone={mealTotal === 100 ? 'good' : 'warn'}>{mealTotal}%</Badge>
            </div>
          </div>
        )}
      </Card>

      {/* ── Calorie cycling (PRO) ──────────────────────────────────────── */}
      <Card
        title={
          <span className="row" style={{ gap: 7 }}>
            Calorie cycling <ProBadge />
          </span>
        }
        icon="calendar"
      >
        {!pro ? (
          <div className="small muted">
            Set a different goal for each weekday — eat a little less midweek, a little more at the
            weekend, same weekly total.
          </div>
        ) : (
          <div className="stack">
            <div className="small muted">
              Leave a day at 0 to use your standard {goal} cal goal.
            </div>
            <div className="grid grid--4">
              {DAYS_SHORT.map((d, i) => (
                <Field key={d} label={d}>
                  <Input
                    type="number"
                    inputMode="numeric"
                    value={weekly[i] || ''}
                    placeholder={String(goal)}
                    onChange={(e) => {
                      const next = [...weekly]
                      next[i] = Number(e.target.value) || 0
                      patch({ weeklyCalorieGoals: next })
                    }}
                  />
                </Field>
              ))}
            </div>
            <div className="row row--between small">
              <span className="muted">Weekly total</span>
              <span className="num" style={{ fontWeight: 700 }}>
                {weekly.reduce((s: number, v: number) => s + (v || goal), 0)} cal
              </span>
            </div>
          </div>
        )}
      </Card>

      {/* ── Nutrient goals ─────────────────────────────────────────────── */}
      <Card title="Nutrient targets" icon="target">
        <div className="grid grid--2">
          {(
            [
              ['fiber', 'Fibre (g)'],
              ['sugar', 'Sugar limit (g)'],
              ['satFat', 'Sat. fat limit (g)'],
              ['sodium', 'Sodium limit (mg)'],
              ['cholesterol', 'Cholesterol limit (mg)'],
              ['potassium', 'Potassium (mg)'],
              ['calcium', 'Calcium (mg)'],
              ['iron', 'Iron (mg)'],
            ] as const
          ).map(([key, label]) => (
            <Field key={key} label={label}>
              <Input
                type="number"
                inputMode="numeric"
                value={profile.nutrientGoals[key]}
                onChange={(e) =>
                  patch({
                    nutrientGoals: { ...profile.nutrientGoals, [key]: Number(e.target.value) },
                  })
                }
              />
            </Field>
          ))}
        </div>
      </Card>

      <Card title="Water" icon="water">
        <Field label="Daily water goal (ml)">
          <Input
            type="number"
            inputMode="numeric"
            step={250}
            value={profile.waterGoalMl}
            onChange={(e) => patch({ waterGoalMl: Number(e.target.value) })}
          />
        </Field>
        <div style={{ marginTop: 10 }}>
          <Bar value={profile.waterGoalMl} max={4000} color="var(--water)" thin />
          <div className="tiny faint" style={{ marginTop: 5 }}>
            Common guidance lands around 2,000–3,000 ml a day including food.
          </div>
        </div>
      </Card>

      <Button block onClick={() => nav.go('dashboard')}>
        Done
      </Button>
    </div>
  )
}

function Line({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="row row--between">
      <span className="small muted">
        {color && <span className="dot" style={{ display: 'inline-block', background: color, marginRight: 7 }} />}
        {label}
      </span>
      <span className="num small" style={{ fontWeight: 700 }}>{value}</span>
    </div>
  )
}
