import { useMemo, useState } from 'react'
import type { Nav } from '../App'
import { useStore } from '../state/store'
import { daySummary, movingAverage, weightSeries, currentStreak, longestStreak } from '../state/selectors'
import type { MeasurementKey } from '../lib/types'
import { bmi, bmiCategory, formatLength, formatWeight, kg as toKg, lb, cm as toCm, inch } from '../lib/nutrition'
import { formatShort, lastNDays, today, diffDays } from '../lib/date'
import {
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Icon,
  Input,
  Segmented,
  Sheet,
  useToast,
} from '../components/ui'
import { HeatStrip, LineChart } from '../components/charts'

type Range = 30 | 90 | 180 | 365

const MEASUREMENTS: Array<{ key: MeasurementKey; label: string }> = [
  { key: 'neck', label: 'Neck' },
  { key: 'chest', label: 'Chest' },
  { key: 'waist', label: 'Waist' },
  { key: 'hips', label: 'Hips' },
  { key: 'thigh', label: 'Thigh' },
  { key: 'arm', label: 'Arm' },
  { key: 'calf', label: 'Calf' },
]

export default function Progress({ nav }: { nav: Nav }) {
  const { state, dispatch } = useStore()
  const toast = useToast()
  const { profile } = state
  const metric = profile.units === 'metric'

  const [range, setRange] = useState<Range>(90)
  const [logging, setLogging] = useState(false)
  const [measuring, setMeasuring] = useState<MeasurementKey | null>(null)

  const dates = useMemo(() => lastNDays(range), [range])

  const weightData = useMemo(() => {
    const series = weightSeries(state, dates)
    const trend = movingAverage(series, 7)
    return {
      points: dates.map((d, i) => ({
        label: formatShort(d),
        value: series[i] == null ? null : metric ? series[i]! : lb(series[i]!),
      })),
      trend: trend.map((v) => (v == null ? null : metric ? v : lb(v))),
    }
  }, [state, dates, metric])

  const calorieData = useMemo(
    () =>
      dates.map((d) => {
        const s = daySummary(state, d, state.weights.at(-1)?.weightKg ?? profile.startWeightKg)
        return { label: formatShort(d), value: s.logged ? Math.round(s.totals.calories) : null }
      }),
    [state, dates, profile.startWeightKg],
  )

  const current = state.weights.at(-1)
  const start = state.weights[0]
  const totalChange = current && start ? current.weightKg - start.weightKg : 0
  const toGoal = current ? current.weightKg - profile.goalWeightKg : 0
  const bmiValue = current ? bmi(current.weightKg, profile.heightCm) : 0
  const bmiCat = bmiCategory(bmiValue)

  /** Average weekly rate over the last 28 days of weigh-ins. */
  const weeklyRate = useMemo(() => {
    const recent = state.weights.filter((w) => diffDays(today(), w.date) <= 28)
    if (recent.length < 2) return null
    const first = recent[0]
    const last = recent.at(-1)!
    const days = Math.max(diffDays(last.date, first.date), 1)
    return ((last.weightKg - first.weightKg) / days) * 7
  }, [state.weights])

  const habit = useMemo(() => {
    const days = lastNDays(28)
    return days.map((d) => {
      const s = daySummary(state, d, current?.weightKg ?? profile.startWeightKg)
      return {
        key: d,
        intensity: s.complete ? 1 : s.logged ? 0.45 : 0,
        title: `${formatShort(d)} — ${s.complete ? 'complete' : s.logged ? 'partly logged' : 'nothing logged'}`,
      }
    })
  }, [state, current, profile.startWeightKg])

  return (
    <div className="stack stack--lg">
      <div className="row row--between">
        <h1 className="h1">Progress</h1>
        <Button variant="primary" size="sm" icon="plus" onClick={() => setLogging(true)}>
          Log weight
        </Button>
      </div>

      <div className="grid grid--4">
        <Metric
          label="Current"
          value={current ? formatWeight(current.weightKg, profile.units) : '—'}
        />
        <Metric
          label="Change"
          value={`${totalChange > 0 ? '+' : ''}${formatWeight(totalChange, profile.units)}`}
          tone={totalChange <= 0 ? 'good' : 'warn'}
        />
        <Metric
          label={toGoal > 0 ? 'To lose' : toGoal < 0 ? 'To gain' : 'At goal'}
          value={formatWeight(Math.abs(toGoal), profile.units)}
        />
        <Metric label="BMI" value={bmiValue ? bmiValue.toFixed(1) : '—'} badge={bmiValue ? bmiCat : undefined} />
      </div>

      <Segmented
        block
        value={String(range)}
        onChange={(v) => setRange(Number(v) as Range)}
        options={[
          { value: '30', label: '30 days' },
          { value: '90', label: '90 days' },
          { value: '180', label: '6 months' },
          { value: '365', label: '1 year' },
        ]}
      />

      <Card title="Weight" icon="scale">
        <LineChart
          data={weightData.points}
          trend={weightData.trend}
          goal={metric ? profile.goalWeightKg : lb(profile.goalWeightKg)}
          goalLabel="goal"
          format={(v) => `${v.toFixed(1)} ${metric ? 'kg' : 'lb'}`}
        />
        <div className="row row--between small muted" style={{ marginTop: 10 }}>
          <span>
            <span className="dot" style={{ display: 'inline-block', background: 'var(--text-faint)', marginRight: 6 }} />
            7-day average
          </span>
          {weeklyRate != null && (
            <span className={weeklyRate <= 0 ? 'good' : 'warn'}>
              {weeklyRate > 0 ? '+' : ''}
              {formatWeight(weeklyRate, profile.units)} / week
            </span>
          )}
        </div>
      </Card>

      <Card title="Calories" icon="chart">
        <LineChart
          data={calorieData}
          color="var(--carbs)"
          goal={daySummary(state, today(), current?.weightKg ?? profile.startWeightKg).baseGoal}
          format={(v) => `${Math.round(v)} cal`}
        />
      </Card>

      <Card title="Consistency" icon="flame">
        <div className="row row--between" style={{ marginBottom: 12 }}>
          <div>
            <div className="big-num" style={{ color: 'var(--exercise)' }}>{currentStreak(state)}</div>
            <div className="tiny muted">current streak</div>
          </div>
          <div className="center">
            <div className="num" style={{ fontSize: 20, fontWeight: 800 }}>{longestStreak(state)}</div>
            <div className="tiny muted">longest</div>
          </div>
          <div className="center">
            <div className="num" style={{ fontSize: 20, fontWeight: 800 }}>
              {habit.filter((h) => h.intensity > 0).length}/28
            </div>
            <div className="tiny muted">days logged</div>
          </div>
        </div>
        <HeatStrip cells={habit} columns={14} />
        <div className="tiny faint" style={{ marginTop: 8 }}>
          Last four weeks — darker means a completed day.
        </div>
      </Card>

      <Card title="Body measurements" icon="ruler" flush>
        <div className="list">
          {MEASUREMENTS.map((m) => {
            const entries = state.measurements.filter((x) => x.key === m.key)
            const latest = entries.at(-1)
            const first = entries[0]
            const delta = latest && first ? latest.cm - first.cm : 0
            return (
              <button
                key={m.key}
                type="button"
                className="list__item list__item--tappable"
                onClick={() => setMeasuring(m.key)}
              >
                <div className="list__main">
                  <div className="list__name">{m.label}</div>
                  <div className="list__meta">
                    {latest ? `Last logged ${formatShort(latest.date)}` : 'Not tracked yet'}
                  </div>
                </div>
                <div className="list__right">
                  <div className="num" style={{ fontWeight: 650 }}>
                    {latest ? formatLength(latest.cm, profile.units) : '—'}
                  </div>
                  {entries.length > 1 && (
                    <div className={`tiny num ${delta <= 0 ? 'good' : 'warn'}`}>
                      {delta > 0 ? '+' : ''}
                      {formatLength(delta, profile.units)}
                    </div>
                  )}
                </div>
                <Icon name="chevron-right" size={17} style={{ color: 'var(--text-faint)' }} />
              </button>
            )
          })}
        </div>
      </Card>

      <Card title="Weigh-in history" icon="calendar" flush>
        {state.weights.length === 0 ? (
          <Empty icon="scale" title="No weigh-ins yet" />
        ) : (
          <div className="list">
            {[...state.weights].reverse().slice(0, 20).map((w, i, arr) => {
              const prev = arr[i + 1]
              const delta = prev ? w.weightKg - prev.weightKg : 0
              return (
                <div className="list__item" key={w.date}>
                  <div className="list__main">
                    <div className="list__name">{formatShort(w.date)}</div>
                    {w.bodyFatPct != null && (
                      <div className="list__meta num">{w.bodyFatPct}% body fat</div>
                    )}
                  </div>
                  <div className="list__right">
                    <div className="num" style={{ fontWeight: 650 }}>
                      {formatWeight(w.weightKg, profile.units)}
                    </div>
                    {prev && (
                      <div className={`tiny num ${delta <= 0 ? 'good' : 'warn'}`}>
                        {delta > 0 ? '+' : ''}
                        {formatWeight(delta, profile.units, 2)}
                      </div>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="trash"
                    aria-label={`Delete weigh-in for ${formatShort(w.date)}`}
                    onClick={() => dispatch({ type: 'weight/remove', date: w.date })}
                  />
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <LogWeightSheet open={logging} onClose={() => setLogging(false)} defaultDate={nav.date} />

      <LogMeasurementSheet
        measureKey={measuring}
        label={MEASUREMENTS.find((m) => m.key === measuring)?.label ?? ''}
        onClose={() => setMeasuring(null)}
        onSave={(cm) => {
          if (!measuring) return
          dispatch({ type: 'measurement/log', entry: { date: today(), key: measuring, cm } })
          toast('Measurement saved')
          setMeasuring(null)
        }}
      />
    </div>
  )
}

function Metric({
  label,
  value,
  tone,
  badge,
}: {
  label: string
  value: string
  tone?: string
  badge?: { label: string; tone: string }
}) {
  return (
    <div className="card">
      <div className="card__body" style={{ padding: 13 }}>
        <div className="tiny muted">{label}</div>
        <div className={`num ${tone ?? ''}`} style={{ fontSize: 18, fontWeight: 800, marginTop: 2 }}>
          {value}
        </div>
        {badge && (
          <div style={{ marginTop: 5 }}>
            <Badge tone={badge.tone as 'good'}>{badge.label}</Badge>
          </div>
        )}
      </div>
    </div>
  )
}

function LogWeightSheet({
  open,
  onClose,
  defaultDate,
}: {
  open: boolean
  onClose: () => void
  defaultDate: string
}) {
  const { state, dispatch } = useStore()
  const toast = useToast()
  const metric = state.profile.units === 'metric'
  const last = state.weights.at(-1)?.weightKg ?? state.profile.startWeightKg

  const [date, setDate] = useState(defaultDate)
  const [value, setValue] = useState('')
  const [bodyFat, setBodyFat] = useState('')

  const parsed = Number(value.replace(',', '.')) || 0
  const asKg = metric ? parsed : toKg(parsed)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Log weight"
      footer={
        <Button
          variant="primary"
          block
          disabled={asKg <= 0}
          onClick={() => {
            dispatch({
              type: 'weight/log',
              entry: {
                date,
                weightKg: asKg,
                bodyFatPct: bodyFat ? Number(bodyFat) : undefined,
              },
            })
            toast('Weight logged')
            setValue('')
            setBodyFat('')
            onClose()
          }}
        >
          Save
        </Button>
      }
    >
      <div className="stack">
        <Field label="Date">
          <Input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field
          label={`Weight (${metric ? 'kg' : 'lb'})`}
          hint={`Last: ${formatWeight(last, state.profile.units)}`}
        >
          <Input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={(metric ? last : lb(last)).toFixed(1)}
            autoFocus
          />
        </Field>
        <Field label="Body fat % (optional)">
          <Input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={bodyFat}
            onChange={(e) => setBodyFat(e.target.value)}
            placeholder="—"
          />
        </Field>
      </div>
    </Sheet>
  )
}

function LogMeasurementSheet({
  measureKey,
  label,
  onClose,
  onSave,
}: {
  measureKey: MeasurementKey | null
  label: string
  onClose: () => void
  onSave: (cm: number) => void
}) {
  const { state } = useStore()
  const metric = state.profile.units === 'metric'
  const [value, setValue] = useState('')

  if (!measureKey) return null

  const history = state.measurements.filter((m) => m.key === measureKey).slice(-8).reverse()
  const parsed = Number(value.replace(',', '.')) || 0
  const asCm = metric ? parsed : toCm(parsed)

  return (
    <Sheet
      open
      onClose={onClose}
      title={label}
      footer={
        <Button variant="primary" block disabled={asCm <= 0} onClick={() => onSave(asCm)}>
          Save measurement
        </Button>
      }
    >
      <div className="stack">
        <Field label={`${label} (${metric ? 'cm' : 'in'})`}>
          <Input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            autoFocus
          />
        </Field>
        {history.length > 0 && (
          <>
            <div className="upper muted">History</div>
            <div className="list">
              {history.map((h) => (
                <div className="list__item" key={h.date} style={{ padding: '8px 0' }}>
                  <span className="small" style={{ flex: 1 }}>{formatShort(h.date)}</span>
                  <span className="num small" style={{ fontWeight: 650 }}>
                    {metric ? `${h.cm.toFixed(1)} cm` : `${inch(h.cm).toFixed(1)} in`}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </Sheet>
  )
}
