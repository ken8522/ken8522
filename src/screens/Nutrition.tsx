import { useMemo, useState } from 'react'
import type { Nav } from '../App'
import { useCurrentWeight, useStore } from '../state/store'
import { NUTRIENT_ROWS, daySummary, goalForNutrient } from '../state/selectors'
import { MEAL_LABELS, MEAL_SLOTS, type Nutrients } from '../lib/types'
import { macroSplit, sumNutrients } from '../lib/nutrition'
import { friendlyDate, lastNDays, formatShort } from '../lib/date'
import { Badge, Bar, Button, Card, Empty, ProGate, Segmented } from '../components/ui'
import { Donut, StackedBar } from '../components/charts'

type Scope = 'day' | 'week'

/**
 * PRO nutrient dashboard — the full micronutrient breakdown for a day or a
 * rolling week, plus where each nutrient came from.
 */
export default function NutritionScreen({ nav }: { nav: Nav }) {
  const { state, dispatch } = useStore()
  const weight = useCurrentWeight()
  const { profile } = state
  const [scope, setScope] = useState<Scope>('day')

  const dates = useMemo(
    () => (scope === 'day' ? [nav.date] : lastNDays(7, nav.date)),
    [scope, nav.date],
  )

  const days = useMemo(
    () => dates.map((d) => daySummary(state, d, weight)),
    [state, dates, weight],
  )

  const loggedDays = days.filter((d) => d.logged).length || 1
  const totals = useMemo(() => sumNutrients(days.map((d) => d.totals)), [days])
  /** Weekly view reports the per-day average so goals stay comparable. */
  const shown: Nutrients = useMemo(() => {
    if (scope === 'day') return totals
    const out = {} as Nutrients
    for (const [k, v] of Object.entries(totals)) {
      if (typeof v === 'number') (out[k as keyof Nutrients] as number) = v / loggedDays
    }
    return out
  }, [totals, scope, loggedDays])

  const dayGoal = days.at(-1)?.baseGoal ?? 2000
  const split = macroSplit(shown)

  const mealBreakdown = useMemo(
    () =>
      MEAL_SLOTS.map((m) => ({
        meal: m,
        totals: sumNutrients(days.map((d) => d.mealTotals[m])),
      })),
    [days],
  )

  if (!profile.premium) {
    return (
      <Card>
        <ProGate
          feature="The nutrient dashboard"
          onUpgrade={() => dispatch({ type: 'profile/update', patch: { premium: true } })}
        />
      </Card>
    )
  }

  if (totals.calories < 1) {
    return (
      <div className="stack stack--lg">
        <h1 className="h1">Nutrition</h1>
        <Card>
          <Empty
            icon="plate"
            title="Nothing logged for this period"
            hint="Log some food and the full nutrient breakdown appears here."
            action={<Button variant="primary" icon="plus" onClick={() => nav.openLog()}>Log food</Button>}
          />
        </Card>
      </div>
    )
  }

  return (
    <div className="stack stack--lg">
      <div>
        <h1 className="h1">Nutrition</h1>
        <div className="small muted">
          {scope === 'day' ? friendlyDate(nav.date) : `7 days to ${formatShort(nav.date)} · daily average`}
        </div>
      </div>

      <Segmented
        block
        value={scope}
        onChange={setScope}
        options={[
          { value: 'day', label: 'This day' },
          { value: 'week', label: 'Weekly average' },
        ]}
      />

      <Card title="Macronutrient split" icon="chart">
        <div className="row" style={{ gap: 20, flexWrap: 'wrap' }}>
          <Donut
            size={140}
            slices={[
              { label: 'Carbs', value: shown.carbs * 4, color: 'var(--carbs)' },
              { label: 'Fat', value: shown.fat * 9, color: 'var(--fat)' },
              { label: 'Protein', value: shown.protein * 4, color: 'var(--protein)' },
            ]}
            center={
              <>
                <div className="num" style={{ fontSize: 24, fontWeight: 800 }}>
                  {Math.round(shown.calories)}
                </div>
                <div className="tiny faint">cal / day</div>
              </>
            }
          />
          <div className="stack" style={{ flex: 1, minWidth: 200 }}>
            {(
              [
                ['Protein', shown.protein, days.at(-1)!.macroTargets.protein, split.protein, 'var(--protein)'],
                ['Carbs', shown.carbs, days.at(-1)!.macroTargets.carbs, split.carbs, 'var(--carbs)'],
                ['Fat', shown.fat, days.at(-1)!.macroTargets.fat, split.fat, 'var(--fat)'],
              ] as const
            ).map(([label, value, goal, pct, color]) => (
              <div className="stack stack--sm" key={label}>
                <div className="row row--between">
                  <span className="small" style={{ fontWeight: 650 }}>
                    <span className="dot" style={{ display: 'inline-block', background: color, marginRight: 7 }} />
                    {label}
                  </span>
                  <span className="small num muted">
                    {Math.round(value)} / {goal} g · {pct}%
                  </span>
                </div>
                <Bar value={value} max={goal} color={color} thin />
              </div>
            ))}
          </div>
        </div>
      </Card>

      <Card title="Nutrients" icon="target" flush>
        <div className="list">
          {NUTRIENT_ROWS.map((row) => {
            const value = (shown[row.key] as number) ?? 0
            const goal = goalForNutrient(profile, row.key, dayGoal)
            if (goal == null) return null
            const pct = Math.round((value / goal) * 100)
            const over = row.limit ? pct > 100 : false
            const under = !row.limit && pct < 70

            return (
              <div className="list__item" key={row.key} style={{ display: 'block' }}>
                <div className="row row--between" style={{ marginBottom: 6 }}>
                  <span className="small" style={{ fontWeight: 650 }}>
                    {row.label}
                    {row.limit && <span className="tiny faint"> · limit</span>}
                  </span>
                  <span className="row" style={{ gap: 8 }}>
                    <span className="num small muted">
                      {value < 10 ? value.toFixed(1) : Math.round(value)} / {goal} {row.unit}
                    </span>
                    <Badge tone={over ? 'bad' : under ? 'warn' : 'good'}>{pct}%</Badge>
                  </span>
                </div>
                <Bar
                  value={value}
                  max={goal}
                  thin
                  color={over ? 'var(--bad)' : under ? 'var(--warn)' : 'var(--good)'}
                  overColor={row.limit ? 'var(--bad)' : 'var(--good)'}
                />
              </div>
            )
          })}
        </div>
      </Card>

      <Card title="Calories by meal" icon="plate" flush>
        <div className="list">
          {mealBreakdown.map(({ meal, totals: t }) => {
            const cals = scope === 'week' ? t.calories / loggedDays : t.calories
            const pct = totals.calories > 0 ? Math.round((t.calories / totals.calories) * 100) : 0
            return (
              <div className="list__item" key={meal} style={{ display: 'block' }}>
                <div className="row row--between" style={{ marginBottom: 6 }}>
                  <span className="small" style={{ fontWeight: 650 }}>{MEAL_LABELS[meal]}</span>
                  <span className="small num muted">
                    {Math.round(cals)} cal · {pct}%
                  </span>
                </div>
                <StackedBar
                  segments={[
                    { label: 'Carbs', value: t.carbs * 4, color: 'var(--carbs)' },
                    { label: 'Fat', value: t.fat * 9, color: 'var(--fat)' },
                    { label: 'Protein', value: t.protein * 4, color: 'var(--protein)' },
                  ]}
                />
              </div>
            )
          })}
        </div>
      </Card>

      <Card title="Top contributors" icon="star" flush>
        <TopFoods dates={dates} />
      </Card>
    </div>
  )
}

function TopFoods({ dates }: { dates: string[] }) {
  const { state } = useStore()

  const rows = useMemo(() => {
    const set = new Set(dates)
    const map = new Map<string, { name: string; calories: number; count: number }>()
    for (const e of state.diary) {
      if (!set.has(e.date)) continue
      const n = e.food.nutrients.calories
      const factor =
        ((e.food.servings[e.servingIndex]?.factor ?? 1) /
          (e.food.servings[e.food.defaultServing]?.factor || 1)) *
        e.quantity
      const cur = map.get(e.food.name) ?? { name: e.food.name, calories: 0, count: 0 }
      cur.calories += n * factor
      cur.count += 1
      map.set(e.food.name, cur)
    }
    return [...map.values()].sort((a, b) => b.calories - a.calories).slice(0, 8)
  }, [state.diary, dates])

  const max = rows[0]?.calories ?? 1

  if (!rows.length) return <Empty icon="plate" title="Nothing logged yet" />

  return (
    <div className="list">
      {rows.map((r) => (
        <div className="list__item" key={r.name} style={{ display: 'block' }}>
          <div className="row row--between" style={{ marginBottom: 6 }}>
            <span className="small truncate" style={{ fontWeight: 600 }}>{r.name}</span>
            <span className="small num muted">
              {Math.round(r.calories)} cal
              {r.count > 1 && ` · ×${r.count}`}
            </span>
          </div>
          <Bar value={r.calories} max={max} thin />
        </div>
      ))}
    </div>
  )
}
