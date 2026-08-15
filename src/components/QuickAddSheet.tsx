import { useState } from 'react'
import type { Nav } from '../App'
import type { Food, MealSlot } from '../lib/types'
import { MEAL_LABELS, MEAL_SLOTS } from '../lib/types'
import { caloriesFromMacros, kg } from '../lib/nutrition'
import { uid } from '../lib/storage'
import { useStore } from '../state/store'
import { Button, Field, Icon, Input, Select, Sheet, useToast, type IconName } from './ui'

type Mode = 'menu' | 'calories' | 'water' | 'weight'

/** The central + button: fast paths for the four things people log most. */
export default function QuickAddSheet({
  open,
  onClose,
  nav,
}: {
  open: boolean
  onClose: () => void
  nav: Nav
}) {
  const { state, dispatch } = useStore()
  const toast = useToast()
  const [mode, setMode] = useState<Mode>('menu')

  const close = () => {
    setMode('menu')
    onClose()
  }

  const actions: Array<{ icon: IconName; label: string; desc: string; run: () => void }> = [
    {
      icon: 'search',
      label: 'Food',
      desc: 'Search the database or scan a barcode',
      run: () => {
        close()
        nav.openLog(suggestMeal())
      },
    },
    {
      icon: 'bolt',
      label: 'Quick calories',
      desc: 'Log calories and macros without a food',
      run: () => setMode('calories'),
    },
    {
      icon: 'dumbbell',
      label: 'Exercise',
      desc: 'Cardio or a strength session',
      run: () => {
        close()
        nav.go('exercise')
      },
    },
    {
      icon: 'water',
      label: 'Water',
      desc: 'Top up today’s intake',
      run: () => setMode('water'),
    },
    {
      icon: 'scale',
      label: 'Weight',
      desc: 'Record today’s weigh-in',
      run: () => setMode('weight'),
    },
  ]

  return (
    <Sheet
      open={open}
      onClose={close}
      title={
        mode === 'menu'
          ? 'Quick add'
          : mode === 'calories'
            ? 'Quick add calories'
            : mode === 'water'
              ? 'Log water'
              : 'Log weight'
      }
    >
      {mode === 'menu' && (
        <div className="stack stack--sm">
          {actions.map((a) => (
            <button
              key={a.label}
              type="button"
              className="row"
              style={{
                gap: 13,
                padding: '13px 14px',
                borderRadius: 'var(--r)',
                border: '1px solid var(--border)',
                background: 'var(--surface)',
                textAlign: 'left',
                width: '100%',
              }}
              onClick={a.run}
            >
              <span
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 'var(--r-pill)',
                  background: 'var(--surface-2)',
                  display: 'grid',
                  placeItems: 'center',
                  flex: 'none',
                  color: 'var(--brand)',
                }}
              >
                <Icon name={a.icon} size={19} />
              </span>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 650, fontSize: 14.5 }}>{a.label}</span>
                <span className="tiny muted">{a.desc}</span>
              </span>
              <span className="spacer" />
              <Icon name="chevron-right" size={17} style={{ color: 'var(--text-faint)' }} />
            </button>
          ))}
        </div>
      )}

      {mode === 'calories' && (
        <QuickCalories
          onCancel={() => setMode('menu')}
          onSubmit={(food, meal) => {
            dispatch({ type: 'diary/add', date: nav.date, meal, food, quantity: 1, servingIndex: 0 })
            toast(`${Math.round(food.nutrients.calories)} cal added`)
            close()
          }}
        />
      )}

      {mode === 'water' && (
        <WaterQuick
          current={state.water.find((w) => w.date === nav.date)?.ml ?? 0}
          goal={state.profile.waterGoalMl}
          onAdd={(ml) => {
            dispatch({ type: 'water/add', date: nav.date, ml })
            toast(`+${ml} ml water`)
          }}
          onDone={close}
        />
      )}

      {mode === 'weight' && (
        <WeightQuick
          onSubmit={(weightKg) => {
            dispatch({ type: 'weight/log', entry: { date: nav.date, weightKg } })
            toast('Weight logged')
            close()
          }}
        />
      )}
    </Sheet>
  )
}

/** Pick the meal that best matches the current time of day. */
function suggestMeal(): MealSlot {
  const h = new Date().getHours()
  if (h < 10.5) return 'breakfast'
  if (h < 15) return 'lunch'
  if (h < 21) return 'dinner'
  return 'snacks'
}

function QuickCalories({
  onSubmit,
  onCancel,
}: {
  onSubmit: (food: Food, meal: MealSlot) => void
  onCancel: () => void
}) {
  const [calories, setCalories] = useState('')
  const [protein, setProtein] = useState('')
  const [carbs, setCarbs] = useState('')
  const [fat, setFat] = useState('')
  const [meal, setMeal] = useState<MealSlot>(suggestMeal())

  const n = (v: string) => Number(v.replace(',', '.')) || 0
  const derived = caloriesFromMacros(n(protein), n(carbs), n(fat))
  const cals = n(calories) || derived

  return (
    <div className="stack">
      <Field label="Calories" hint={derived > 0 ? `Macros above total ${Math.round(derived)} cal` : undefined}>
        <Input
          type="number"
          inputMode="numeric"
          value={calories}
          onChange={(e) => setCalories(e.target.value)}
          placeholder={derived ? String(Math.round(derived)) : '0'}
          autoFocus
        />
      </Field>
      <div className="grid grid--3">
        <Field label="Protein (g)">
          <Input type="number" inputMode="decimal" value={protein} onChange={(e) => setProtein(e.target.value)} placeholder="0" />
        </Field>
        <Field label="Carbs (g)">
          <Input type="number" inputMode="decimal" value={carbs} onChange={(e) => setCarbs(e.target.value)} placeholder="0" />
        </Field>
        <Field label="Fat (g)">
          <Input type="number" inputMode="decimal" value={fat} onChange={(e) => setFat(e.target.value)} placeholder="0" />
        </Field>
      </div>
      <Field label="Meal">
        <Select value={meal} onChange={(e) => setMeal(e.target.value as MealSlot)}>
          {MEAL_SLOTS.map((m) => (
            <option key={m} value={m}>{MEAL_LABELS[m]}</option>
          ))}
        </Select>
      </Field>
      <div className="row" style={{ gap: 10 }}>
        <Button block onClick={onCancel}>Back</Button>
        <Button
          variant="primary"
          block
          disabled={cals <= 0}
          onClick={() =>
            onSubmit(
              {
                id: uid(),
                name: 'Quick added calories',
                nutrients: { calories: cals, protein: n(protein), carbs: n(carbs), fat: n(fat) },
                servings: [{ label: 'entry', factor: 1 }],
                defaultServing: 0,
                source: 'quick-add',
              },
              meal,
            )
          }
        >
          Add {cals > 0 ? `${Math.round(cals)} cal` : ''}
        </Button>
      </div>
    </div>
  )
}

function WaterQuick({
  current,
  goal,
  onAdd,
  onDone,
}: {
  current: number
  goal: number
  onAdd: (ml: number) => void
  onDone: () => void
}) {
  return (
    <div className="stack">
      <div className="center">
        <div className="big-num" style={{ color: 'var(--water)' }}>{current} ml</div>
        <div className="small muted">of {goal} ml goal</div>
      </div>
      <div className="grid grid--3">
        {[250, 500, 750].map((ml) => (
          <Button key={ml} icon="water" onClick={() => onAdd(ml)}>+{ml}</Button>
        ))}
      </div>
      <Button variant="ghost" block onClick={() => onAdd(-250)} disabled={current <= 0}>
        Undo 250 ml
      </Button>
      <Button variant="primary" block onClick={onDone}>Done</Button>
    </div>
  )
}

function WeightQuick({ onSubmit }: { onSubmit: (kgValue: number) => void }) {
  const { state } = useStore()
  const metric = state.profile.units === 'metric'
  const last = state.weights.at(-1)?.weightKg ?? state.profile.startWeightKg
  const [value, setValue] = useState('')

  const parsed = Number(value.replace(',', '.')) || 0
  const asKg = metric ? parsed : kg(parsed)

  return (
    <div className="stack">
      <Field label={`Weight (${metric ? 'kg' : 'lb'})`} hint={`Last logged: ${(metric ? last : last / 0.45359237).toFixed(1)} ${metric ? 'kg' : 'lb'}`}>
        <Input
          type="number"
          inputMode="decimal"
          step="0.1"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={(metric ? last : last / 0.45359237).toFixed(1)}
          autoFocus
        />
      </Field>
      <Button variant="primary" block disabled={asKg <= 0} onClick={() => onSubmit(asKg)}>
        Save weigh-in
      </Button>
    </div>
  )
}
