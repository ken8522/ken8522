import { useMemo, useState } from 'react'
import type { Nav } from '../App'
import { useCurrentWeight, useStore } from '../state/store'
import { CARDIO_EXERCISES, STRENGTH_EXERCISES } from '../data/exercises'
import { cardioCalories, strengthCalories } from '../lib/nutrition'
import { addDays, friendlyDate, lastNDays, DAYS_SHORT, weekdayOf, today } from '../lib/date'
import type { ExerciseDef } from '../lib/types'
import {
  Button,
  Card,
  Empty,
  Field,
  Icon,
  Input,
  Sheet,
  useToast,
} from '../components/ui'
import { BarChart } from '../components/charts'

export default function ExerciseScreen({ nav }: { nav: Nav }) {
  const { state, dispatch } = useStore()
  const weight = useCurrentWeight()
  const toast = useToast()

  const [picking, setPicking] = useState<'cardio' | 'strength' | null>(null)
  const [selected, setSelected] = useState<ExerciseDef | null>(null)
  const [query, setQuery] = useState('')

  const dayEntries = state.exercises.filter((e) => e.date === nav.date)
  const dayTotal = dayEntries.reduce((s, e) => s + e.caloriesBurned, 0)

  const week = useMemo(() => {
    const days = lastNDays(7, nav.date)
    return days.map((d) => ({
      label: DAYS_SHORT[weekdayOf(d)],
      value: state.exercises.filter((e) => e.date === d).reduce((s, e) => s + e.caloriesBurned, 0),
      highlight: d === nav.date,
    }))
  }, [state.exercises, nav.date])

  const weekTotal = week.reduce((s, d) => s + d.value, 0)

  const list = useMemo(() => {
    const source = picking === 'cardio' ? CARDIO_EXERCISES : STRENGTH_EXERCISES
    const q = query.trim().toLowerCase()
    const filtered = q ? source.filter((e) => e.name.toLowerCase().includes(q)) : source
    const groups = new Map<string, ExerciseDef[]>()
    for (const e of filtered) {
      const k = e.category ?? 'Other'
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k)!.push(e)
    }
    return [...groups.entries()]
  }, [picking, query])

  return (
    <div className="stack stack--lg">
      <div className="row row--between">
        <Button variant="ghost" icon="chevron-left" aria-label="Previous day" onClick={() => nav.setDate(addDays(nav.date, -1))} />
        <div className="center">
          <div className="h2">{friendlyDate(nav.date)}</div>
          <div className="tiny muted">{dayTotal} cal burned</div>
        </div>
        <Button
          variant="ghost"
          icon="chevron-right"
          aria-label="Next day"
          disabled={nav.date >= today()}
          onClick={() => nav.setDate(addDays(nav.date, 1))}
        />
      </div>

      <div className="grid grid--2">
        <Button variant="primary" size="lg" icon="flame" onClick={() => setPicking('cardio')}>
          Cardio
        </Button>
        <Button size="lg" icon="dumbbell" onClick={() => setPicking('strength')}>
          Strength
        </Button>
      </div>

      <Card title="Logged today" icon="dumbbell" flush>
        {dayEntries.length === 0 ? (
          <Empty icon="dumbbell" title="Nothing logged yet" hint="Cardio burn is added back to your calorie budget." />
        ) : (
          <div className="list">
            {dayEntries.map((e) => (
              <div className="list__item" key={e.id}>
                <Icon
                  name={e.type === 'cardio' ? 'flame' : 'dumbbell'}
                  size={18}
                  style={{ color: 'var(--exercise)', flex: 'none' }}
                />
                <div className="list__main">
                  <div className="list__name truncate">{e.name}</div>
                  <div className="list__meta">
                    {e.type === 'cardio'
                      ? `${e.minutes} min`
                      : `${e.sets} sets × ${e.reps} reps${e.weight ? ` @ ${e.weight} kg` : ''}`}
                  </div>
                </div>
                <div className="list__right">
                  <div className="num" style={{ fontWeight: 700 }}>{e.caloriesBurned}</div>
                  <div className="tiny faint">cal</div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  icon="trash"
                  aria-label={`Remove ${e.name}`}
                  onClick={() => {
                    dispatch({ type: 'exercise/remove', id: e.id })
                    toast('Workout removed')
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="This week" icon="chart">
        <div className="row row--between" style={{ marginBottom: 12 }}>
          <div>
            <div className="big-num" style={{ color: 'var(--exercise)' }}>{weekTotal}</div>
            <div className="tiny muted">calories burned in 7 days</div>
          </div>
          <div className="center">
            <div className="num" style={{ fontWeight: 800, fontSize: 20 }}>
              {week.filter((d) => d.value > 0).length}
            </div>
            <div className="tiny muted">active days</div>
          </div>
        </div>
        <BarChart data={week} color="var(--exercise)" unit=" cal" />
      </Card>

      {/* ── Exercise picker ────────────────────────────────────────────── */}
      <Sheet
        open={picking !== null && !selected}
        onClose={() => {
          setPicking(null)
          setQuery('')
        }}
        title={picking === 'cardio' ? 'Cardio exercise' : 'Strength exercise'}
        flush
      >
        <div style={{ padding: '12px 16px' }}>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercises"
            autoFocus
            aria-label="Search exercises"
          />
        </div>
        {list.length === 0 ? (
          <Empty icon="search" title="No matching exercise" />
        ) : (
          list.map(([category, items]) => (
            <div key={category}>
              <div
                className="upper muted"
                style={{ padding: '10px 16px 6px', background: 'var(--surface-2)' }}
              >
                {category}
              </div>
              <div className="list">
                {items.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className="list__item list__item--tappable"
                    onClick={() => setSelected(e)}
                  >
                    <div className="list__main">
                      <div className="list__name truncate">{e.name}</div>
                      {e.met && (
                        <div className="list__meta num">
                          ~{cardioCalories(e.met, weight, 30)} cal per 30 min
                        </div>
                      )}
                    </div>
                    <Icon name="chevron-right" size={17} style={{ color: 'var(--text-faint)' }} />
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </Sheet>

      <LogExerciseSheet
        def={selected}
        weightKg={weight}
        onClose={() => setSelected(null)}
        onSubmit={(entry) => {
          dispatch({ type: 'exercise/add', entry: { ...entry, date: nav.date } })
          toast(`${entry.name} logged`)
          setSelected(null)
          setPicking(null)
          setQuery('')
        }}
      />
    </div>
  )
}

function LogExerciseSheet({
  def,
  weightKg,
  onClose,
  onSubmit,
}: {
  def: ExerciseDef | null
  weightKg: number
  onClose: () => void
  onSubmit: (entry: {
    type: 'cardio' | 'strength'
    name: string
    minutes?: number
    sets?: number
    reps?: number
    weight?: number
    caloriesBurned: number
  }) => void
}) {
  const [minutes, setMinutes] = useState('30')
  const [sets, setSets] = useState('3')
  const [reps, setReps] = useState('10')
  const [load, setLoad] = useState('')
  const [manualCals, setManualCals] = useState('')

  if (!def) return null

  const mins = Number(minutes) || 0
  const auto =
    def.type === 'cardio'
      ? cardioCalories(def.met ?? 5, weightKg, mins)
      : strengthCalories(weightKg, Math.max(Number(sets) || 0, 1) * 3)
  const calories = Number(manualCals) || auto

  return (
    <Sheet
      open
      onClose={onClose}
      title={def.name}
      footer={
        <Button
          variant="primary"
          block
          disabled={calories <= 0}
          onClick={() =>
            onSubmit(
              def.type === 'cardio'
                ? { type: 'cardio', name: def.name, minutes: mins, caloriesBurned: calories }
                : {
                    type: 'strength',
                    name: def.name,
                    sets: Number(sets) || 0,
                    reps: Number(reps) || 0,
                    weight: Number(load) || undefined,
                    caloriesBurned: calories,
                  },
            )
          }
        >
          Log {calories} cal
        </Button>
      }
    >
      <div className="stack">
        {def.type === 'cardio' ? (
          <>
            <Field label="Duration (minutes)">
              <Input
                type="number"
                inputMode="numeric"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                autoFocus
              />
            </Field>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {[15, 30, 45, 60, 90].map((m) => (
                <button
                  key={m}
                  type="button"
                  className="chip"
                  aria-pressed={mins === m}
                  onClick={() => setMinutes(String(m))}
                >
                  {m} min
                </button>
              ))}
            </div>
            <div className="card">
              <div className="card__body small muted">
                Estimated from MET {def.met} at {weightKg.toFixed(1)} kg bodyweight —{' '}
                <strong className="num">{auto} cal</strong>.
              </div>
            </div>
          </>
        ) : (
          <div className="grid grid--3">
            <Field label="Sets">
              <Input type="number" inputMode="numeric" value={sets} onChange={(e) => setSets(e.target.value)} autoFocus />
            </Field>
            <Field label="Reps">
              <Input type="number" inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} />
            </Field>
            <Field label="Weight (kg)">
              <Input type="number" inputMode="decimal" value={load} onChange={(e) => setLoad(e.target.value)} placeholder="—" />
            </Field>
          </div>
        )}

        <Field label="Calories burned" hint="Override the estimate if your tracker says otherwise.">
          <Input
            type="number"
            inputMode="numeric"
            value={manualCals}
            onChange={(e) => setManualCals(e.target.value)}
            placeholder={String(auto)}
          />
        </Field>
      </div>
    </Sheet>
  )
}
