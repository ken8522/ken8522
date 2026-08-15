import { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import {
  ACTIVITY_LABELS,
  calorieGoal,
  cm as toCm,
  inch,
  kg as toKg,
  lb,
  macroTargets,
  tdee,
} from '../lib/nutrition'
import type { ActivityLevel, GoalDirection, Profile, Sex, Units } from '../lib/types'
import { today } from '../lib/date'
import { Button, Field, Icon, Input, LogoMark, Segmented, Select } from '../components/ui'
import { Donut } from '../components/charts'

const STEPS = ['Welcome', 'About you', 'Your body', 'Your goal', 'Activity', 'Your plan'] as const

export default function Onboarding() {
  const { state, dispatch } = useStore()
  const [step, setStep] = useState(0)
  const [p, setP] = useState<Profile>(state.profile)

  const patch = (v: Partial<Profile>) => setP((s) => ({ ...s, ...v }))
  const metric = p.units === 'metric'

  const preview = useMemo(() => {
    const maintenance = Math.round(tdee(p, p.startWeightKg))
    const goal = calorieGoal(p, p.startWeightKg)
    return { maintenance, goal, macros: macroTargets(p.macroGoals, goal) }
  }, [p])

  const weeks = Math.abs(p.startWeightKg - p.goalWeightKg) / Math.max(p.rateKgPerWeek, 0.05)
  const eta = new Date()
  eta.setDate(eta.getDate() + Math.round(weeks * 7))

  const finish = () => {
    dispatch({ type: 'profile/update', patch: { ...p, onboarded: true } })
    dispatch({ type: 'weight/log', entry: { date: today(), weightKg: p.startWeightKg } })
  }

  const canAdvance =
    step !== 2 || (p.heightCm > 60 && p.startWeightKg > 20 && p.goalWeightKg > 20)

  return (
    <div className="app" style={{ paddingBottom: 0 }}>
      <div className="page" style={{ maxWidth: 520, paddingTop: 28 }}>
        <div className="stack stack--lg">
          <div className="row" style={{ gap: 10 }}>
            <LogoMark size={32} />
            <div className="h2">
              NutriTrack <span style={{ color: 'var(--brand)' }}>Pro</span>
            </div>
          </div>

          <div className="row" style={{ gap: 5 }}>
            {STEPS.map((s, i) => (
              <div
                key={s}
                title={s}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 99,
                  background: i <= step ? 'var(--brand)' : 'var(--surface-2)',
                  transition: 'background 0.3s',
                }}
              />
            ))}
          </div>

          {step === 0 && (
            <div className="stack">
              <h1 className="h1">Let’s build your plan.</h1>
              <p className="muted">
                Six quick questions and we’ll work out your calorie and macro targets using the
                Mifflin–St&nbsp;Jeor equation — the same formula dietitians use.
              </p>
              <ul className="stack stack--sm" style={{ marginTop: 6 }}>
                {[
                  ['target', 'Personalised calorie & macro goals'],
                  ['barcode', 'Barcode scanning and a full food database'],
                  ['chart', 'Nutrient dashboards, trends and reports'],
                  ['timer', 'Fasting timer, water and exercise tracking'],
                ].map(([icon, text]) => (
                  <li key={text} className="row" style={{ gap: 10 }}>
                    <Icon name={icon as 'target'} size={18} style={{ color: 'var(--brand)', flex: 'none' }} />
                    <span className="small">{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {step === 1 && (
            <div className="stack">
              <h1 className="h1">About you</h1>
              <Field label="What should we call you?">
                <Input value={p.name} onChange={(e) => patch({ name: e.target.value })} placeholder="Your name" />
              </Field>
              <Field label="Units">
                <Segmented
                  block
                  value={p.units}
                  onChange={(units: Units) => patch({ units })}
                  options={[
                    { value: 'metric', label: 'Metric (kg / cm)' },
                    { value: 'imperial', label: 'Imperial (lb / ft)' },
                  ]}
                />
              </Field>
              <Field label="Sex" hint="Used only for the metabolic rate equation.">
                <Segmented
                  block
                  value={p.sex}
                  onChange={(sex: Sex) => patch({ sex })}
                  options={[
                    { value: 'female', label: 'Female' },
                    { value: 'male', label: 'Male' },
                  ]}
                />
              </Field>
              <Field label="Year of birth">
                <Input
                  type="number"
                  inputMode="numeric"
                  value={p.birthYear}
                  onChange={(e) => patch({ birthYear: Number(e.target.value) })}
                />
              </Field>
            </div>
          )}

          {step === 2 && (
            <div className="stack">
              <h1 className="h1">Your body</h1>
              {metric ? (
                <Field label="Height (cm)">
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={Math.round(p.heightCm)}
                    onChange={(e) => patch({ heightCm: Number(e.target.value) })}
                  />
                </Field>
              ) : (
                <div className="grid grid--2">
                  <Field label="Height (ft)">
                    <Input
                      type="number"
                      value={Math.floor(inch(p.heightCm) / 12)}
                      onChange={(e) =>
                        patch({ heightCm: toCm(Number(e.target.value) * 12 + (inch(p.heightCm) % 12)) })
                      }
                    />
                  </Field>
                  <Field label="Height (in)">
                    <Input
                      type="number"
                      value={Math.round(inch(p.heightCm) % 12)}
                      onChange={(e) =>
                        patch({
                          heightCm: toCm(Math.floor(inch(p.heightCm) / 12) * 12 + Number(e.target.value)),
                        })
                      }
                    />
                  </Field>
                </div>
              )}
              <div className="grid grid--2">
                <Field label={`Current weight (${metric ? 'kg' : 'lb'})`}>
                  <Input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={metric ? p.startWeightKg.toFixed(1) : lb(p.startWeightKg).toFixed(1)}
                    onChange={(e) =>
                      patch({
                        startWeightKg: metric ? Number(e.target.value) : toKg(Number(e.target.value)),
                      })
                    }
                  />
                </Field>
                <Field label={`Goal weight (${metric ? 'kg' : 'lb'})`}>
                  <Input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    value={metric ? p.goalWeightKg.toFixed(1) : lb(p.goalWeightKg).toFixed(1)}
                    onChange={(e) =>
                      patch({
                        goalWeightKg: metric ? Number(e.target.value) : toKg(Number(e.target.value)),
                      })
                    }
                  />
                </Field>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="stack">
              <h1 className="h1">Your goal</h1>
              <Segmented
                block
                value={p.goal}
                onChange={(goal: GoalDirection) => patch({ goal })}
                options={[
                  { value: 'lose', label: 'Lose' },
                  { value: 'maintain', label: 'Maintain' },
                  { value: 'gain', label: 'Gain' },
                ]}
              />
              {p.goal !== 'maintain' && (
                <Field
                  label={`Weekly rate`}
                  hint={
                    p.rateKgPerWeek >= 0.9
                      ? 'An aggressive pace — expect real hunger. 0.5 kg/week is more sustainable.'
                      : 'A steady, sustainable pace.'
                  }
                >
                  <Select
                    value={p.rateKgPerWeek}
                    onChange={(e) => patch({ rateKgPerWeek: Number(e.target.value) })}
                  >
                    {[0.25, 0.5, 0.75, 1].map((r) => (
                      <option key={r} value={r}>
                        {metric ? `${r} kg` : `${lb(r).toFixed(1)} lb`} per week
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
              {p.goal !== 'maintain' && (
                <div className="card">
                  <div className="card__body small">
                    At this pace you’d reach{' '}
                    <strong>
                      {metric ? `${p.goalWeightKg.toFixed(1)} kg` : `${lb(p.goalWeightKg).toFixed(1)} lb`}
                    </strong>{' '}
                    around{' '}
                    <strong>
                      {eta.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                    </strong>{' '}
                    — about {Math.round(weeks)} weeks.
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="stack">
              <h1 className="h1">How active are you?</h1>
              <p className="muted small">Not counting workouts you log — just your normal day.</p>
              <div className="stack stack--sm">
                {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((a) => {
                  const [title, desc] = ACTIVITY_LABELS[a].split(' — ')
                  return (
                    <button
                      key={a}
                      type="button"
                      className="row"
                      style={{
                        gap: 12,
                        padding: '13px 14px',
                        borderRadius: 'var(--r)',
                        border: `1.5px solid ${p.activity === a ? 'var(--brand)' : 'var(--border)'}`,
                        background: p.activity === a ? 'var(--brand-soft)' : 'var(--surface)',
                        textAlign: 'left',
                      }}
                      onClick={() => patch({ activity: a })}
                    >
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <span style={{ display: 'block', fontWeight: 650, fontSize: 14.5 }}>{title}</span>
                        <span className="tiny muted">{desc}</span>
                      </span>
                      {p.activity === a && (
                        <Icon name="check" size={18} style={{ color: 'var(--brand)', flex: 'none' }} />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="stack">
              <h1 className="h1">Your daily plan</h1>
              <div className="card">
                <div className="card__body">
                  <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
                    <Donut
                      size={120}
                      slices={[
                        { label: 'Carbs', value: preview.macros.carbs * 4, color: 'var(--carbs)' },
                        { label: 'Fat', value: preview.macros.fat * 9, color: 'var(--fat)' },
                        { label: 'Protein', value: preview.macros.protein * 4, color: 'var(--protein)' },
                      ]}
                      center={
                        <>
                          <div className="num" style={{ fontSize: 24, fontWeight: 800 }}>{preview.goal}</div>
                          <div className="tiny faint">cal / day</div>
                        </>
                      }
                    />
                    <div className="stack stack--sm" style={{ flex: 1, minWidth: 140 }}>
                      {(
                        [
                          ['Protein', preview.macros.protein, 'var(--protein)'],
                          ['Carbs', preview.macros.carbs, 'var(--carbs)'],
                          ['Fat', preview.macros.fat, 'var(--fat)'],
                        ] as const
                      ).map(([label, g, color]) => (
                        <div className="row" key={label} style={{ gap: 9 }}>
                          <span className="dot" style={{ background: color }} />
                          <span className="small" style={{ flex: 1, fontWeight: 600 }}>{label}</span>
                          <span className="num small" style={{ fontWeight: 700 }}>{g} g</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              <div className="small muted">
                Your body burns roughly <strong className="num">{preview.maintenance}</strong> cal a day at
                this weight and activity level. {p.goal === 'lose' && 'Eating below that creates the deficit.'}
                {p.goal === 'gain' && 'Eating above that creates the surplus.'}
                {p.goal === 'maintain' && 'This plan holds you steady.'} You can change any of it later
                in Goals.
              </div>
            </div>
          )}

          <div className="row" style={{ gap: 10 }}>
            {step > 0 && (
              <Button block onClick={() => setStep((s) => s - 1)}>Back</Button>
            )}
            {step < STEPS.length - 1 ? (
              <Button variant="primary" block disabled={!canAdvance} onClick={() => setStep((s) => s + 1)}>
                Continue
              </Button>
            ) : (
              <Button variant="primary" block icon="check" onClick={finish}>
                Start tracking
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
