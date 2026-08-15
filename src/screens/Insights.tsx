import { useMemo } from 'react'
import type { Nav } from '../App'
import { useCurrentWeight, useStore } from '../state/store'
import { daySummary, movingAverage, weightSeries } from '../state/selectors'
import { formatWeight, macroSplit, sumNutrients } from '../lib/nutrition'
import { DAYS_SHORT, formatShort, lastNDays, weekdayOf } from '../lib/date'
import { Badge, Card, Icon, ProGate, type IconName } from '../components/ui'
import { BarChart } from '../components/charts'
import { Button } from '../components/ui'

interface Insight {
  icon: IconName
  tone: 'good' | 'warn' | 'bad' | 'info'
  title: string
  body: string
}

/**
 * A weekly digest: a handful of plain-language observations derived from the
 * last 7–28 days. Every claim here is computed, never canned.
 */
export default function Insights({ nav }: { nav: Nav }) {
  const { state, dispatch } = useStore()
  const weight = useCurrentWeight()
  const { profile } = state

  const week = useMemo(() => lastNDays(7), [])
  const month = useMemo(() => lastNDays(28), [])

  const weekDays = useMemo(() => week.map((d) => daySummary(state, d, weight)), [state, week, weight])
  const monthDays = useMemo(() => month.map((d) => daySummary(state, d, weight)), [state, month, weight])

  const logged = weekDays.filter((d) => d.logged)
  const totals = sumNutrients(logged.map((d) => d.totals))
  const avgCals = logged.length ? totals.calories / logged.length : 0
  const goal = weekDays.at(-1)?.baseGoal ?? 2000
  const split = macroSplit(totals)

  const insights = useMemo<Insight[]>(() => {
    const out: Insight[] = []
    if (!logged.length) return out

    // Consistency
    const rate = logged.length / 7
    out.push({
      icon: 'calendar',
      tone: rate >= 0.85 ? 'good' : rate >= 0.5 ? 'warn' : 'bad',
      title: `You logged ${logged.length} of the last 7 days`,
      body:
        rate >= 0.85
          ? 'That consistency is what makes the trend line trustworthy. Keep it up.'
          : 'Tracking most days makes the weight trend far more reliable — aim for at least 6 of 7.',
    })

    // Calorie adherence
    const delta = avgCals - goal
    out.push({
      icon: 'target',
      tone: Math.abs(delta) <= goal * 0.07 ? 'good' : 'warn',
      title: `Averaging ${Math.round(avgCals)} cal against a ${goal} goal`,
      body:
        Math.abs(delta) <= goal * 0.07
          ? 'Right on plan. Small daily variation is normal and fine.'
          : delta > 0
            ? `About ${Math.round(delta)} cal a day over — roughly ${(((delta * 7) / 7700)).toFixed(2)} kg per week slower than planned.`
            : `About ${Math.round(-delta)} cal a day under target. Eating too little often backfires through hunger later in the week.`,
    })

    // Protein
    const proteinGoal = weekDays.at(-1)?.macroTargets.protein ?? 0
    const avgProtein = logged.length ? totals.protein / logged.length : 0
    if (proteinGoal > 0) {
      const pct = avgProtein / proteinGoal
      out.push({
        icon: 'bolt',
        tone: pct >= 0.9 ? 'good' : 'warn',
        title: `Protein averaging ${Math.round(avgProtein)} g of ${proteinGoal} g`,
        body:
          pct >= 0.9
            ? 'Enough to protect lean mass while the scale moves.'
            : 'Adding a protein source to breakfast is usually the easiest way to close this gap.',
      })
    }

    // Fibre
    const avgFiber = logged.length ? (totals.fiber ?? 0) / logged.length : 0
    out.push({
      icon: 'plate',
      tone: avgFiber >= profile.nutrientGoals.fiber * 0.8 ? 'good' : 'warn',
      title: `Fibre averaging ${Math.round(avgFiber)} g a day`,
      body:
        avgFiber >= profile.nutrientGoals.fiber * 0.8
          ? 'Good — fibre is the single best predictor of how full a diet feels.'
          : `Target is ${profile.nutrientGoals.fiber} g. Beans, berries and whole grains move this fastest.`,
    })

    // Sodium
    const avgSodium = logged.length ? (totals.sodium ?? 0) / logged.length : 0
    if (avgSodium > profile.nutrientGoals.sodium) {
      out.push({
        icon: 'info',
        tone: 'warn',
        title: `Sodium averaging ${Math.round(avgSodium)} mg`,
        body: `That's above the ${profile.nutrientGoals.sodium} mg guideline, and it also inflates scale weight through water retention.`,
      })
    }

    // Weekend pattern
    const weekend = weekDays.filter((d) => [0, 6].includes(weekdayOf(d.date)) && d.logged)
    const weekday = weekDays.filter((d) => ![0, 6].includes(weekdayOf(d.date)) && d.logged)
    if (weekend.length && weekday.length) {
      const we = weekend.reduce((s, d) => s + d.totals.calories, 0) / weekend.length
      const wd = weekday.reduce((s, d) => s + d.totals.calories, 0) / weekday.length
      if (we - wd > 250) {
        out.push({
          icon: 'chart',
          tone: 'warn',
          title: `Weekends run ${Math.round(we - wd)} cal higher`,
          body: 'A common pattern. Calorie cycling — a slightly lower weekday goal — can absorb this without feeling restrictive.',
        })
      }
    }

    // Weight trend
    const series = weightSeries(state, month)
    const trend = movingAverage(series, 7).filter((v): v is number => v != null)
    if (trend.length >= 8) {
      const change = trend.at(-1)! - trend[0]
      const perWeek = (change / month.length) * 7
      const expected = profile.goal === 'lose' ? -profile.rateKgPerWeek : profile.goal === 'gain' ? profile.rateKgPerWeek : 0
      const onTrack = expected === 0 ? Math.abs(perWeek) < 0.15 : Math.sign(perWeek) === Math.sign(expected)
      out.push({
        icon: perWeek <= 0 ? 'trending-down' : 'trending-up',
        tone: onTrack ? 'good' : 'warn',
        title: `Trend weight moving ${formatWeight(perWeek, profile.units, 2)} per week`,
        body: onTrack
          ? 'Moving the direction you planned. The 7-day average filters out day-to-day water noise.'
          : 'Not the direction your goal expects. Four weeks of consistent logging usually explains why.',
      })
    }

    // Exercise
    const activeDays = monthDays.filter((d) => d.exercises.length > 0).length
    out.push({
      icon: 'dumbbell',
      tone: activeDays >= 12 ? 'good' : 'info',
      title: `${activeDays} active days in the last 4 weeks`,
      body:
        activeDays >= 12
          ? 'Consistent training — it protects lean mass and makes the deficit easier to hold.'
          : 'Even three sessions a week meaningfully changes body composition at the same calorie intake.',
    })

    return out
  }, [logged, avgCals, goal, totals, weekDays, monthDays, profile, state, month])

  const dayBars = weekDays.map((d) => ({
    label: DAYS_SHORT[weekdayOf(d.date)],
    value: Math.round(d.totals.calories),
  }))

  if (!profile.premium) {
    return (
      <Card>
        <ProGate
          feature="Weekly insights"
          onUpgrade={() => dispatch({ type: 'profile/update', patch: { premium: true } })}
        />
      </Card>
    )
  }

  return (
    <div className="stack stack--lg">
      <div>
        <h1 className="h1">Insights</h1>
        <div className="small muted">
          {formatShort(week[0])} – {formatShort(week.at(-1)!)}
        </div>
      </div>

      {!logged.length ? (
        <Card>
          <div className="empty">
            <Icon name="chart" size={30} style={{ opacity: 0.5 }} />
            <div style={{ fontWeight: 620, color: 'var(--text-muted)', marginTop: 6 }}>
              Nothing logged this week
            </div>
            <div className="tiny" style={{ marginTop: 4 }}>
              Insights appear after a few days of tracking.
            </div>
            <div style={{ marginTop: 14 }}>
              <Button variant="primary" icon="plus" onClick={() => nav.openLog()}>
                Log food
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <>
          <Card title="This week at a glance" icon="chart">
            <div className="grid grid--4" style={{ marginBottom: 16 }}>
              <Tile label="Avg calories" value={Math.round(avgCals)} />
              <Tile label="Days logged" value={`${logged.length}/7`} />
              <Tile label="Avg protein" value={`${Math.round(totals.protein / logged.length)} g`} />
              <Tile
                label="Avg score"
                value={Math.round(logged.reduce((s, d) => s + d.score, 0) / logged.length)}
              />
            </div>
            <BarChart data={dayBars} goal={goal} unit=" cal" />
            <div className="row row--between small muted" style={{ marginTop: 14 }}>
              <span>Macro split</span>
              <span className="num">
                {split.protein}% P · {split.carbs}% C · {split.fat}% F
              </span>
            </div>
          </Card>

          <div className="stack">
            {insights.map((ins) => (
              <Card key={ins.title}>
                <div className="row" style={{ gap: 13, alignItems: 'flex-start' }}>
                  <span
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 'var(--r-pill)',
                      display: 'grid',
                      placeItems: 'center',
                      flex: 'none',
                      background: `color-mix(in srgb, ${toneColor(ins.tone)} 15%, transparent)`,
                      color: toneColor(ins.tone),
                    }}
                  >
                    <Icon name={ins.icon} size={18} />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 8, marginBottom: 3 }}>
                      <span className="h3">{ins.title}</span>
                      {ins.tone === 'good' && <Badge tone="good">on track</Badge>}
                    </div>
                    <div className="small muted">{ins.body}</div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function Tile({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="num" style={{ fontSize: 19, fontWeight: 800 }}>{value}</div>
      <div className="tiny muted">{label}</div>
    </div>
  )
}

function toneColor(tone: Insight['tone']): string {
  return tone === 'good'
    ? 'var(--good)'
    : tone === 'warn'
      ? 'var(--warn)'
      : tone === 'bad'
        ? 'var(--bad)'
        : 'var(--accent)'
}
