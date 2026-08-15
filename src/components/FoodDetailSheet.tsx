import { useEffect, useMemo, useState } from 'react'
import type { Food, ISODate, MealSlot } from '../lib/types'
import { MEAL_LABELS, MEAL_SLOTS } from '../lib/types'
import { entryNutrients } from '../lib/nutrition'
import { Badge, Button, Field, Icon, Input, Select, Sheet } from './ui'
import NutritionFacts from './NutritionFacts'

export interface LogTarget {
  meal: MealSlot
  date: ISODate
}

/**
 * Serving / quantity picker with a live nutrition panel. Used for both adding a
 * new diary entry and editing an existing one.
 */
export default function FoodDetailSheet({
  food,
  open,
  onClose,
  onSubmit,
  onDelete,
  initialQuantity = 1,
  initialServing,
  target,
  onTargetChange,
  submitLabel = 'Add to Diary',
  showMealPicker = true,
}: {
  food: Food | null
  open: boolean
  onClose: () => void
  onSubmit: (quantity: number, servingIndex: number) => void
  onDelete?: () => void
  initialQuantity?: number
  initialServing?: number
  target?: LogTarget
  onTargetChange?: (t: LogTarget) => void
  submitLabel?: string
  showMealPicker?: boolean
}) {
  const [quantity, setQuantity] = useState(String(initialQuantity))
  const [serving, setServing] = useState(initialServing ?? food?.defaultServing ?? 0)

  useEffect(() => {
    if (!open || !food) return
    setQuantity(String(initialQuantity))
    setServing(initialServing ?? food.defaultServing)
  }, [open, food, initialQuantity, initialServing])

  const qty = Number(quantity.replace(',', '.')) || 0

  const nutrients = useMemo(
    () => (food ? entryNutrients(food, qty, serving) : null),
    [food, qty, serving],
  )

  if (!food || !nutrients) return null

  const servingLabel = food.servings[serving]?.label ?? ''

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={food.name}
      footer={
        <>
          {onDelete && (
            <Button variant="danger" icon="trash" onClick={onDelete} aria-label="Delete entry" />
          )}
          <Button
            variant="primary"
            block
            disabled={qty <= 0}
            onClick={() => onSubmit(qty, serving)}
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      <div className="stack">
        <div className="row row--wrap" style={{ gap: 6 }}>
          {food.brand && <span className="small muted">{food.brand}</span>}
          {food.verified && (
            <Badge tone="verified">
              <Icon name="check" size={10} /> Verified
            </Badge>
          )}
          {food.source === 'recipe' && <Badge>Recipe</Badge>}
          {food.source === 'custom' && <Badge>My Food</Badge>}
        </div>

        <div className="grid grid--2">
          <Field label="Number of servings">
            <Input
              type="text"
              inputMode="decimal"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              onFocus={(e) => e.target.select()}
            />
          </Field>
          <Field label="Serving size">
            <Select value={serving} onChange={(e) => setServing(Number(e.target.value))}>
              {food.servings.map((s, i) => (
                <option key={`${s.label}-${i}`} value={i}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {showMealPicker && target && onTargetChange && (
          <Field label="Meal">
            <Select
              value={target.meal}
              onChange={(e) => onTargetChange({ ...target, meal: e.target.value as MealSlot })}
            >
              {MEAL_SLOTS.map((m) => (
                <option key={m} value={m}>
                  {MEAL_LABELS[m]}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {[0.5, 1, 1.5, 2, 3].map((q) => (
            <button
              key={q}
              type="button"
              className="chip"
              aria-pressed={qty === q}
              onClick={() => setQuantity(String(q))}
            >
              {q}×
            </button>
          ))}
        </div>

        <div className="divider" />

        <NutritionFacts
          nutrients={nutrients}
          servingLabel={`${qty} × ${servingLabel}`}
          compact
        />
      </div>
    </Sheet>
  )
}
