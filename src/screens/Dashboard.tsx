import { useMemo } from 'react'
import type { Nav } from '../App'
import { useCurrentWeight, useStore } from '../state/store'
import { currentStreak, daySummary, mealCalorieGoal } from '../state/selectors'
import { MEAL_LABELS, MEAL_SLOTS } from '../lib/types'
import { formatWeight, lb } from '../lib/nutrition'
import { friendlyDate, lastNDays, formatShort, formatDuration, DAYS_SHORT, weekdayOf } from '../lib/date'
import { Badge, Bar, Button, Card, Icon, ProBadge } from '../components/ui'
import { BarChart, Ring, StackedBar } from '../components/charts'

export default function Dashboard({ nav }: { nav: Nav }) {
  const { state, dispatch } = useStore()
  const weight = useCurrentWeight()
  const { profile } = state

  const day = useMemo(() => daySummary(state, nav.date, weight), [state, nav.date, weight])
  const streak = useMemo(() => currentStreak(state), [state])

  const week = useMemo(() => {
    const days = lastNDays(7, nav.date)
    return days.map((d) => {
      const s = daySummary(state, d, weight)
      return {
        label: DAYS_SHORT[weekdayOf(d)],
        value: Math.round(s.totals.calories),
        highlight: d === nav.date,
      }
    })
  }, [state, weight, nav.date])

  const activeFast = state.fasting.find((f) => !f.endedAt)
  const eaten = Math.round(day.totals.calories)
  const macros = day.macroTargets

  return (
    <div className="stack stack--lg">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="row row--between">
        <div>
          <div className="h1">
            {greeting()}
            {profile.name ? `, ${profile.name.split(' ')[0]}` : ''}
          </div>
          <div className="small muted">{friendlyDate(nav.date)}</div>
        </div>
        {streak > 0 && (
          <div className="row" style={{ gap: 5, color: 'var(--exercise)' }}>
            <Icon name="flame" size={20} filled />
            <span style={{ fontWeight: 800, fontSize: 18 }} className="num">{streak}</span>
            <span className="tiny muted">day streak</span>
          </div>
        )}
      </div>

      {/* ── Calories ───────────────────────────────────────────────────── */}
      <Card>
        <div className="row" style={{ gap: 22, flexWrap: 'wrap', justifyContent: 'center' }}>
          <Ring value={eaten} max={day.goal} size={172}>
            <div className="big-num">{Math.abs(day.remaining)}</div>
            <div className="tiny muted" style={{ marginTop: -3 }}>
              {day.remaining >= 0 ? 'calories left' : 'over goal'}
            </div>
          </Ring>

          <div className="stack" style={{ flex: 1, minWidth: 190 }}>
            <Stat label="Base goal" value={day.baseGoal} icon="target" />
            <Stat label="Food" value={eaten} icon="plate" />
            <Stat
              label="Exercise"
              value={day.exerciseCalories}
              icon="dumbbell"
              tone="var(--exercise)"
              prefix={profile.exerciseAdjustsGoal ? '+' : ''}
            />
            <div className="divider" />
            <div className="row row--between">
              <span className="small muted">Nutrition score</span>
              <Badge tone={day.score >= 70 ? 'good' : day.score >= 45 ? 'warn' : 'bad'}>
                {day.score}/100
              </Badge>
            </div>
          </div>
        </div>

        <div className="divider" style={{ margin: '16px 0 14px' }} />

        <div className="grid grid--3">
          {(
            [
              ['Protein', day.totals.protein, macros.protein, 'var(--protein)'],
              ['Carbs', day.totals.carbs, macros.carbs, 'var(--carbs)'],
              ['Fat', day.totals.fat, macros.fat, 'var(--fat)'],
            ] as const
          ).map(([label, value, goal, color]) => (
            <div key={label} className="stack stack--sm">
              <div className="row row--between">
                <span className="tiny" style={{ fontWeight: 700 }}>{label}</span>
                <span className="tiny muted num">
                  {Math.round(value)}/{goal} g
                </span>
              </div>
              <Bar value={value} max={goal} color={color} thin />
            </div>
          ))}
        </div>
      </Card>

      {/* ── Meals ──────────────────────────────────────────────────────── */}
      <Card
        title="Today’s meals"
        icon="diary"
        flush
        action={
          <Button size="sm" variant="ghost" onClick={() => nav.go('diary')}>
            Open diary
          </Button>
        }
      >
        <div className="list">
          {MEAL_SLOTS.map((meal) => {
            const total = Math.round(day.mealTotals[meal].calories)
            const target = profile.premium ? mealCalorieGoal(profile, meal, day.baseGoal) : 0
            const count = day.byMeal[meal].length
            return (
              <div className="list__item" key={meal}>
                <div className="list__main">
                  <div className="row" style={{ gap: 6 }}>
                    <span className="list__name">{MEAL_LABELS[meal]}</span>
                    {profile.premium && target > 0 && (
                      <span className="tiny faint num">/ {target} cal</span>
                    )}
                  </div>
                  {count > 0 ? (
                    <>
                      <div className="list__meta truncate">
                        {day.byMeal[meal].map((e) => e.food.name).join(', ')}
                      </div>
                      <div style={{ marginTop: 5, maxWidth: 190 }}>
                        <StackedBar
                          height={4}
                          segments={[
                            { label: 'Carbs', value: day.mealTotals[meal].carbs * 4, color: 'var(--carbs)' },
                            { label: 'Fat', value: day.mealTotals[meal].fat * 9, color: 'var(--fat)' },
                            { label: 'Protein', value: day.mealTotals[meal].protein * 4, color: 'var(--protein)' },
                          ]}
                        />
                      </div>
                    </>
                  ) : (
                    <div className="list__meta">Nothing logged yet</div>
                  )}
                </div>
                <div className="list__right">
                  <div className="num" style={{ fontWeight: 700 }}>{total}</div>
                  <div className="tiny faint">cal</div>
                </div>
                <Button
                  size="sm"
                  icon="plus"
                  aria-label={`Add food to ${MEAL_LABELS[meal]}`}
                  onClick={() => nav.openLog(meal, nav.date)}
                />
              </div>
            )
          })}
        </div>
      </Card>

      {/* ── Quick tiles ────────────────────────────────────────────────── */}
      <div className="grid grid--auto">
        <Card title="Water" icon="water">
          <div className="row row--between" style={{ marginBottom: 10 }}>
            <div>
              <div className="big-num" style={{ color: 'var(--water)', fontSize: 26 }}>
                {day.waterMl}
                <span className="small muted" style={{ fontWeight: 500 }}> ml</span>
              </div>
              <div className="tiny muted">of {profile.waterGoalMl} ml</div>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <Button size="sm" onClick={() => dispatch({ type: 'water/add', date: nav.date, ml: 250 })}>
                +250
              </Button>
              <Button size="sm" onClick={() => dispatch({ type: 'water/add', date: nav.date, ml: 500 })}>
                +500
              </Button>
            </div>
          </div>
          <Bar value={day.waterMl} max={profile.waterGoalMl} color="var(--water)" overColor="var(--water)" />
        </Card>

        <Card title="Weight" icon="scale">
          <WeightTile nav={nav} />
        </Card>

        <Card
          title={
            <span className="row" style={{ gap: 6 }}>
              Fasting <ProBadge />
            </span>
          }
          icon="timer"
        >
          {activeFast ? (
            <div>
              <div className="big-num" style={{ fontSize: 26 }}>
                {formatDuration(Date.now() - activeFast.startedAt)}
              </div>
              <div className="tiny muted" style={{ marginBottom: 10 }}>
                of a {activeFast.targetHours}-hour fast
              </div>
              <Bar
                value={(Date.now() - activeFast.startedAt) / 3600000}
                max={activeFast.targetHours}
                color="var(--brand)"
              />
              <Button size="sm" block style={{ marginTop: 10 }} onClick={() => nav.go('fasting')}>
                Open timer
              </Button>
            </div>
          ) : (
            <div>
              <div className="small muted" style={{ marginBottom: 10 }}>
                No fast running. Your usual window is {profile.fastingTargetHours}:
                {24 - profile.fastingTargetHours}.
              </div>
              <Button size="sm" block variant="primary" icon="timer" onClick={() => nav.go('fasting')}>
                Start a fast
              </Button>
            </div>
          )}
        </Card>

        <Card title="Exercise" icon="dumbbell">
          <div className="big-num" style={{ fontSize: 26, color: 'var(--exercise)' }}>
            {day.exerciseCalories}
            <span className="small muted" style={{ fontWeight: 500 }}> cal</span>
          </div>
          <div className="tiny muted" style={{ marginBottom: 10 }}>
            {day.exercises.length
              ? day.exercises.map((e) => e.name).join(', ')
              : 'Nothing logged today'}
          </div>
          <Button size="sm" block icon="plus" onClick={() => nav.go('exercise')}>
            Log a workout
          </Button>
        </Card>
      </div>

      {/* ── Week chart ─────────────────────────────────────────────────── */}
      <Card
        title="Last 7 days"
        icon="chart"
        action={
          <Button size="sm" variant="ghost" onClick={() => nav.go('insights')}>
            Insights
          </Button>
        }
      >
        <BarChart data={week} goal={day.baseGoal} unit=" cal" />
      </Card>

      {/* ── Complete day ───────────────────────────────────────────────── */}
      <Button
        variant={day.complete ? 'outline' : 'primary'}
        block
        size="lg"
        icon={day.complete ? 'check' : 'flame'}
        onClick={() => dispatch({ type: 'day/complete', date: nav.date })}
      >
        {day.complete ? 'Diary complete for today' : 'Mark today complete'}
      </Button>
      {!day.complete && day.logged && (
        <p className="tiny faint center" style={{ marginTop: -8 }}>
          Completing the day keeps your streak alive and locks the day into your weekly report.
        </p>
      )}
    </div>
  )
}

function Stat({
  label,
  value,
  icon,
  tone,
  prefix = '',
}: {
  label: string
  value: number
  icon: 'target' | 'plate' | 'dumbbell'
  tone?: string
  prefix?: string
}) {
  return (
    <div className="row" style={{ gap: 9 }}>
      <Icon name={icon} size={16} style={{ color: tone ?? 'var(--text-faint)', flex: 'none' }} />
      <span className="small muted" style={{ flex: 1 }}>{label}</span>
      <span className="num" style={{ fontWeight: 700, color: tone }}>
        {prefix}
        {Math.round(value)}
      </span>
    </div>
  )
}

function WeightTile({ nav }: { nav: Nav }) {
  const { state } = useStore()
  const { profile, weights } = state
  const current = weights.at(-1)
  const first = weights[0]
  const change = current && first ? current.weightKg - first.weightKg : 0
  const toGoal = current ? current.weightKg - profile.goalWeightKg : 0
  const metric = profile.units === 'metric'

  return (
    <div>
      <div className="row row--between" style={{ alignItems: 'flex-end', marginBottom: 8 }}>
        <div>
          <div className="big-num" style={{ fontSize: 26 }}>
            {current ? (metric ? current.weightKg.toFixed(1) : lb(current.weightKg).toFixed(1)) : '—'}
            <span className="small muted" style={{ fontWeight: 500 }}> {metric ? 'kg' : 'lb'}</span>
          </div>
          <div className="tiny muted">
            {current ? `Logged ${formatShort(current.date)}` : 'No weigh-in yet'}
          </div>
        </div>
        {weights.length > 1 && (
          <div className={`row ${change <= 0 ? 'good' : 'warn'}`} style={{ gap: 3 }}>
            <Icon name={change <= 0 ? 'trending-down' : 'trending-up'} size={16} />
            <span className="num small" style={{ fontWeight: 700 }}>
              {change > 0 ? '+' : ''}
              {formatWeight(Math.abs(change) * (change < 0 ? -1 : 1), profile.units)}
            </span>
          </div>
        )}
      </div>
      <div className="tiny muted" style={{ marginBottom: 10 }}>
        {Math.abs(toGoal) < 0.1
          ? 'You’re at your goal weight.'
          : `${formatWeight(Math.abs(toGoal), profile.units)} ${toGoal > 0 ? 'to lose' : 'to gain'}`}
      </div>
      <Button size="sm" block icon="scale" onClick={() => nav.go('progress')}>
        View progress
      </Button>
    </div>
  )
}

function greeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}
