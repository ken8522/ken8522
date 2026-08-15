import { useState } from 'react'
import type { Nav } from '../App'
import { useStore } from '../state/store'
import type { MealSlot, SavedMeal } from '../lib/types'
import { MEAL_LABELS, MEAL_SLOTS } from '../lib/types'
import { entryNutrients, sumNutrients } from '../lib/nutrition'
import { friendlyDate } from '../lib/date'
import { Button, Card, Empty, Field, Icon, Select, Sheet, useToast } from '../components/ui'
import { StackedBar } from '../components/charts'

export default function SavedMeals({ nav }: { nav: Nav }) {
  const { state, dispatch } = useStore()
  const toast = useToast()
  const [logging, setLogging] = useState<SavedMeal | null>(null)

  return (
    <div className="stack stack--lg">
      <div>
        <h1 className="h1">Saved meals</h1>
        <div className="small muted">
          Combinations you eat often — log the whole thing in one tap.
        </div>
      </div>

      {state.savedMeals.length === 0 ? (
        <Card>
          <Empty
            icon="plate"
            title="No saved meals yet"
            hint="In your diary, open a meal’s ⋯ menu and choose “Save as a reusable meal”."
            action={
              <Button variant="primary" icon="diary" onClick={() => nav.go('diary')}>
                Open diary
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid--auto">
          {state.savedMeals.map((m) => {
            const totals = sumNutrients(
              m.items.map((i) => entryNutrients(i.food, i.quantity, i.servingIndex)),
            )
            return (
              <Card key={m.id}>
                <div className="row row--between" style={{ marginBottom: 6 }}>
                  <span className="h3 truncate">{m.name}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="trash"
                    aria-label={`Delete ${m.name}`}
                    onClick={() => {
                      dispatch({ type: 'meal/remove', id: m.id })
                      toast('Meal deleted')
                    }}
                  />
                </div>

                <div className="row" style={{ gap: 16, marginBottom: 10 }}>
                  <div>
                    <div className="num" style={{ fontWeight: 800, fontSize: 21 }}>
                      {Math.round(totals.calories)}
                    </div>
                    <div className="tiny muted">calories</div>
                  </div>
                  <div className="tiny muted num" style={{ alignSelf: 'center' }}>
                    {Math.round(totals.protein)}p · {Math.round(totals.carbs)}c ·{' '}
                    {Math.round(totals.fat)}f
                  </div>
                </div>

                <StackedBar
                  segments={[
                    { label: 'Carbs', value: totals.carbs * 4, color: 'var(--carbs)' },
                    { label: 'Fat', value: totals.fat * 9, color: 'var(--fat)' },
                    { label: 'Protein', value: totals.protein * 4, color: 'var(--protein)' },
                  ]}
                />

                <ul className="stack stack--sm" style={{ margin: '12px 0' }}>
                  {m.items.map((i, idx) => (
                    <li key={`${i.food.id}-${idx}`} className="row" style={{ gap: 8 }}>
                      <Icon name="check" size={13} style={{ color: 'var(--brand)', flex: 'none' }} />
                      <span className="small truncate" style={{ flex: 1 }}>{i.food.name}</span>
                      <span className="tiny muted num">{i.quantity}×</span>
                    </li>
                  ))}
                </ul>

                <Button variant="primary" block icon="plus" onClick={() => setLogging(m)}>
                  Log this meal
                </Button>
              </Card>
            )
          })}
        </div>
      )}

      <LogMealSheet
        meal={logging}
        date={nav.date}
        onClose={() => setLogging(null)}
        onLog={(slot) => {
          if (!logging) return
          dispatch({ type: 'diary/addMany', date: nav.date, meal: slot, items: logging.items })
          toast(`${logging.name} logged`)
          setLogging(null)
        }}
      />
    </div>
  )
}

function LogMealSheet({
  meal,
  date,
  onClose,
  onLog,
}: {
  meal: SavedMeal | null
  date: string
  onClose: () => void
  onLog: (slot: MealSlot) => void
}) {
  const [slot, setSlot] = useState<MealSlot>('dinner')

  if (!meal) return null

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Log ${meal.name}`}
      footer={
        <Button variant="primary" block onClick={() => onLog(slot)}>
          Add {meal.items.length} item{meal.items.length === 1 ? '' : 's'}
        </Button>
      }
    >
      <div className="stack">
        <div className="small muted">Logging to {friendlyDate(date)}.</div>
        <Field label="Which meal?">
          <Select value={slot} onChange={(e) => setSlot(e.target.value as MealSlot)}>
            {MEAL_SLOTS.map((m) => (
              <option key={m} value={m}>{MEAL_LABELS[m]}</option>
            ))}
          </Select>
        </Field>
      </div>
    </Sheet>
  )
}
