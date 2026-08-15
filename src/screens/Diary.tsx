import { useEffect, useMemo, useState } from 'react'
import type { Nav } from '../App'
import { useCurrentWeight, useStore } from '../state/store'
import { daySummary, mealCalorieGoal } from '../state/selectors'
import type { DiaryEntry, MealSlot } from '../lib/types'
import { MEAL_LABELS, MEAL_SLOTS } from '../lib/types'
import { diaryEntryNutrients } from '../lib/nutrition'
import { addDays, friendlyDate, formatTime, today } from '../lib/date'
import { uid } from '../lib/storage'
import {
  Bar,
  Button,
  Card,
  Empty,
  Field,
  Input,
  Select,
  Sheet,
  Textarea,
  useToast,
} from '../components/ui'
import { StackedBar } from '../components/charts'
import FoodSearchSheet from '../components/FoodSearchSheet'
import FoodDetailSheet from '../components/FoodDetailSheet'
import NutritionFacts from '../components/NutritionFacts'

export default function Diary({
  nav,
  autoOpenMeal,
  onAutoOpened,
}: {
  nav: Nav
  autoOpenMeal?: MealSlot | null
  onAutoOpened?: () => void
}) {
  const { state, dispatch } = useStore()
  const weight = useCurrentWeight()
  const toast = useToast()
  const { profile } = state

  const [searchMeal, setSearchMeal] = useState<MealSlot | null>(null)
  const [editing, setEditing] = useState<DiaryEntry | null>(null)
  const [mealMenu, setMealMenu] = useState<MealSlot | null>(null)
  const [saveMealFor, setSaveMealFor] = useState<MealSlot | null>(null)
  const [showNotes, setShowNotes] = useState(false)
  const [showFacts, setShowFacts] = useState(false)

  useEffect(() => {
    if (autoOpenMeal) {
      setSearchMeal(autoOpenMeal)
      onAutoOpened?.()
    }
  }, [autoOpenMeal, onAutoOpened])

  const day = useMemo(() => daySummary(state, nav.date, weight), [state, nav.date, weight])
  const macros = day.macroTargets

  return (
    <div className="stack stack--lg">
      {/* ── Date navigation ────────────────────────────────────────────── */}
      <div className="row row--between">
        <Button
          variant="ghost"
          icon="chevron-left"
          aria-label="Previous day"
          onClick={() => nav.setDate(addDays(nav.date, -1))}
        />
        <button
          type="button"
          className="stack stack--sm"
          style={{ alignItems: 'center', background: 'none' }}
          onClick={() => nav.setDate(today())}
        >
          <span className="h2">{friendlyDate(nav.date)}</span>
          {nav.date !== today() && <span className="tiny faint">Tap to return to today</span>}
        </button>
        <Button
          variant="ghost"
          icon="chevron-right"
          aria-label="Next day"
          disabled={nav.date >= today()}
          onClick={() => nav.setDate(addDays(nav.date, 1))}
        />
      </div>

      {/* ── Day summary ────────────────────────────────────────────────── */}
      <Card>
        <div className="row row--between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
          {[
            ['Goal', day.goal, ''],
            ['Food', Math.round(day.totals.calories), '−'],
            ['Exercise', day.exerciseCalories, '+'],
            ['Remaining', day.remaining, '='],
          ].map(([label, value, op], i) => (
            <div key={label as string} className="row" style={{ gap: 10 }}>
              {i > 0 && <span className="muted" style={{ fontSize: 15 }}>{op}</span>}
              <div className="center">
                <div
                  className="num"
                  style={{
                    fontWeight: 800,
                    fontSize: 19,
                    color: label === 'Remaining' && (value as number) < 0 ? 'var(--bad)' : undefined,
                  }}
                >
                  {value as number}
                </div>
                <div className="tiny muted">{label as string}</div>
              </div>
            </div>
          ))}
        </div>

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
                  {Math.round(value)}/{goal}
                </span>
              </div>
              <Bar value={value} max={goal} color={color} thin />
            </div>
          ))}
        </div>

        <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          <Button size="sm" icon="chart" onClick={() => setShowFacts(true)}>
            Nutrition
          </Button>
          <Button size="sm" icon="book" onClick={() => setShowNotes(true)}>
            Notes
          </Button>
          <Button
            size="sm"
            icon={day.complete ? 'check' : 'flame'}
            variant={day.complete ? 'primary' : 'default'}
            onClick={() => dispatch({ type: 'day/complete', date: nav.date })}
          >
            {day.complete ? 'Completed' : 'Complete day'}
          </Button>
        </div>
      </Card>

      {/* ── Meals ──────────────────────────────────────────────────────── */}
      {MEAL_SLOTS.map((meal) => {
        const entries = day.byMeal[meal]
        const totals = day.mealTotals[meal]
        const target = profile.premium ? mealCalorieGoal(profile, meal, day.baseGoal) : 0

        return (
          <Card
            key={meal}
            flush
            title={
              <span className="row" style={{ gap: 8 }}>
                {MEAL_LABELS[meal]}
                {target > 0 && (
                  <span className="tiny faint num">
                    {Math.round(totals.calories)} / {target} cal
                  </span>
                )}
              </span>
            }
            action={
              <div className="row" style={{ gap: 4 }}>
                {target === 0 && (
                  <span className="num small" style={{ fontWeight: 700 }}>
                    {Math.round(totals.calories)}
                  </span>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  icon="more"
                  aria-label={`${MEAL_LABELS[meal]} options`}
                  onClick={() => setMealMenu(meal)}
                />
              </div>
            }
          >
            {target > 0 && (
              <div style={{ padding: '0 16px', marginTop: 10 }}>
                <Bar value={totals.calories} max={target} thin />
              </div>
            )}

            {entries.length === 0 ? (
              <div style={{ padding: 14 }}>
                <Button variant="outline" block icon="plus" onClick={() => setSearchMeal(meal)}>
                  Add food
                </Button>
              </div>
            ) : (
              <>
                <div className="list" style={{ marginTop: target > 0 ? 10 : 0 }}>
                  {entries.map((entry) => {
                    const n = diaryEntryNutrients(entry)
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        className="list__item list__item--tappable"
                        onClick={() => setEditing(entry)}
                      >
                        <div className="list__main">
                          <div className="list__name truncate">{entry.food.name}</div>
                          <div className="list__meta truncate">
                            {entry.quantity} × {entry.food.servings[entry.servingIndex]?.label}
                            {profile.premium && ` · ${formatTime(entry.loggedAt)}`}
                          </div>
                        </div>
                        <div className="list__right">
                          <div className="num" style={{ fontWeight: 650 }}>{Math.round(n.calories)}</div>
                          <div className="tiny faint num">
                            {Math.round(n.protein)}p {Math.round(n.carbs)}c {Math.round(n.fat)}f
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
                <div style={{ padding: '12px 16px' }} className="stack stack--sm">
                  <StackedBar
                    segments={[
                      { label: 'Carbs', value: totals.carbs * 4, color: 'var(--carbs)' },
                      { label: 'Fat', value: totals.fat * 9, color: 'var(--fat)' },
                      { label: 'Protein', value: totals.protein * 4, color: 'var(--protein)' },
                    ]}
                  />
                  <Button variant="outline" block size="sm" icon="plus" onClick={() => setSearchMeal(meal)}>
                    Add food
                  </Button>
                </div>
              </>
            )}
          </Card>
        )
      })}

      {/* ── Exercise summary ───────────────────────────────────────────── */}
      <Card
        title="Exercise"
        icon="dumbbell"
        flush
        action={
          <Button size="sm" variant="ghost" onClick={() => nav.go('exercise')}>
            Log
          </Button>
        }
      >
        {day.exercises.length === 0 ? (
          <Empty icon="dumbbell" title="No workouts logged" hint="Cardio and strength both count." />
        ) : (
          <div className="list">
            {day.exercises.map((e) => (
              <div className="list__item" key={e.id}>
                <div className="list__main">
                  <div className="list__name truncate">{e.name}</div>
                  <div className="list__meta">
                    {e.type === 'cardio'
                      ? `${e.minutes} minutes`
                      : `${e.sets} × ${e.reps}${e.weight ? ` @ ${e.weight} kg` : ''}`}
                  </div>
                </div>
                <div className="list__right">
                  <div className="num" style={{ fontWeight: 650, color: 'var(--exercise)' }}>
                    {e.caloriesBurned}
                  </div>
                  <div className="tiny faint">cal</div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  icon="trash"
                  aria-label={`Remove ${e.name}`}
                  onClick={() => dispatch({ type: 'exercise/remove', id: e.id })}
                />
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* ── Sheets ─────────────────────────────────────────────────────── */}
      <FoodSearchSheet
        open={searchMeal !== null}
        meal={searchMeal ?? 'breakfast'}
        date={nav.date}
        onMealChange={setSearchMeal}
        onClose={() => setSearchMeal(null)}
      />

      <FoodDetailSheet
        food={editing?.food ?? null}
        open={!!editing}
        initialQuantity={editing?.quantity ?? 1}
        initialServing={editing?.servingIndex}
        target={editing ? { meal: editing.meal, date: editing.date } : undefined}
        onTargetChange={(t) => editing && dispatch({ type: 'diary/move', id: editing.id, meal: t.meal })}
        onClose={() => setEditing(null)}
        submitLabel="Save changes"
        onSubmit={(quantity, servingIndex) => {
          if (!editing) return
          dispatch({ type: 'diary/update', id: editing.id, patch: { quantity, servingIndex } })
          setEditing(null)
          toast('Entry updated')
        }}
        onDelete={() => {
          if (!editing) return
          dispatch({ type: 'diary/remove', id: editing.id })
          setEditing(null)
          toast('Entry removed')
        }}
      />

      <MealMenuSheet
        meal={mealMenu}
        date={nav.date}
        onClose={() => setMealMenu(null)}
        onSaveMeal={(m) => {
          setMealMenu(null)
          setSaveMealFor(m)
        }}
      />

      <SaveMealSheet
        meal={saveMealFor}
        entries={saveMealFor ? day.byMeal[saveMealFor] : []}
        onClose={() => setSaveMealFor(null)}
      />

      <Sheet open={showFacts} onClose={() => setShowFacts(false)} title={`Nutrition — ${friendlyDate(nav.date)}`}>
        <NutritionFacts nutrients={day.totals} servingLabel="the whole day" />
      </Sheet>

      <NotesSheet open={showNotes} date={nav.date} onClose={() => setShowNotes(false)} />
    </div>
  )
}

/* ── Meal overflow menu ───────────────────────────────────────────────── */
function MealMenuSheet({
  meal,
  date,
  onClose,
  onSaveMeal,
}: {
  meal: MealSlot | null
  date: string
  onClose: () => void
  onSaveMeal: (m: MealSlot) => void
}) {
  const { state, dispatch } = useStore()
  const toast = useToast()
  const [copyFrom, setCopyFrom] = useState(addDays(date, -1))
  const [copySlot, setCopySlot] = useState<MealSlot>(meal ?? 'breakfast')

  useEffect(() => {
    if (meal) setCopySlot(meal)
  }, [meal])

  if (!meal) return null

  const entries = state.diary.filter((e) => e.date === date && e.meal === meal)
  const sourceCount = state.diary.filter((e) => e.date === copyFrom && e.meal === copySlot).length

  return (
    <Sheet open onClose={onClose} title={MEAL_LABELS[meal]}>
      <div className="stack">
        <div className="upper muted">Copy from another day</div>
        <div className="grid grid--2">
          <Field label="Date">
            <Input type="date" value={copyFrom} max={today()} onChange={(e) => setCopyFrom(e.target.value)} />
          </Field>
          <Field label="Meal">
            <Select value={copySlot} onChange={(e) => setCopySlot(e.target.value as MealSlot)}>
              {MEAL_SLOTS.map((m) => (
                <option key={m} value={m}>{MEAL_LABELS[m]}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Button
          icon="copy"
          block
          disabled={sourceCount === 0}
          onClick={() => {
            dispatch({ type: 'diary/copyMeal', from: copyFrom, to: date, fromMeal: copySlot, toMeal: meal })
            toast(`Copied ${sourceCount} item${sourceCount === 1 ? '' : 's'}`)
            onClose()
          }}
        >
          {sourceCount > 0 ? `Copy ${sourceCount} item${sourceCount === 1 ? '' : 's'}` : 'Nothing to copy'}
        </Button>

        <div className="divider" />

        <Button icon="plate" block disabled={entries.length === 0} onClick={() => onSaveMeal(meal)}>
          Save as a reusable meal
        </Button>

        <Button
          icon="trash"
          variant="danger"
          block
          disabled={entries.length === 0}
          onClick={() => {
            entries.forEach((e) => dispatch({ type: 'diary/remove', id: e.id }))
            toast(`${MEAL_LABELS[meal]} cleared`)
            onClose()
          }}
        >
          Clear this meal
        </Button>
      </div>
    </Sheet>
  )
}

/* ── Save meal ────────────────────────────────────────────────────────── */
function SaveMealSheet({
  meal,
  entries,
  onClose,
}: {
  meal: MealSlot | null
  entries: DiaryEntry[]
  onClose: () => void
}) {
  const { dispatch } = useStore()
  const toast = useToast()
  const [name, setName] = useState('')

  useEffect(() => {
    if (meal) setName(`My ${MEAL_LABELS[meal].toLowerCase()}`)
  }, [meal])

  if (!meal) return null

  return (
    <Sheet
      open
      onClose={onClose}
      title="Save as a meal"
      footer={
        <Button
          variant="primary"
          block
          disabled={!name.trim()}
          onClick={() => {
            dispatch({
              type: 'meal/save',
              meal: {
                id: uid(),
                name: name.trim(),
                items: entries.map((e) => ({
                  food: e.food,
                  quantity: e.quantity,
                  servingIndex: e.servingIndex,
                })),
                createdAt: Date.now(),
              },
            })
            toast('Meal saved')
            onClose()
          }}
        >
          Save meal
        </Button>
      }
    >
      <div className="stack">
        <Field label="Meal name">
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <div className="upper muted">Contents</div>
        <ul className="stack stack--sm">
          {entries.map((e) => (
            <li key={e.id} className="row row--between small">
              <span className="truncate">{e.food.name}</span>
              <span className="muted num">
                {e.quantity} × {e.food.servings[e.servingIndex]?.label}
              </span>
            </li>
          ))}
        </ul>
        <div className="small muted">
          Saved meals appear under the <strong>Meals</strong> tab in food search — one tap to log the
          whole thing again.
        </div>
      </div>
    </Sheet>
  )
}

/* ── Daily notes ──────────────────────────────────────────────────────── */
function NotesSheet({
  open,
  date,
  onClose,
}: {
  open: boolean
  date: string
  onClose: () => void
}) {
  const { state, dispatch } = useStore()
  const [text, setText] = useState(state.notes[date] ?? '')

  useEffect(() => {
    setText(state.notes[date] ?? '')
  }, [state.notes, date, open])

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Notes"
      footer={
        <Button
          variant="primary"
          block
          onClick={() => {
            dispatch({ type: 'day/note', date, note: text })
            onClose()
          }}
        >
          Save note
        </Button>
      }
    >
      <Field label={friendlyDate(date)} hint="How you felt, energy, sleep, anything worth remembering.">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} autoFocus />
      </Field>
    </Sheet>
  )
}
