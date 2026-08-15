import { useState } from 'react'
import type { Food, Nutrients } from '../lib/types'
import { uid } from '../lib/storage'
import { Button, Field, Input, Sheet, useToast } from './ui'

const NUM_FIELDS: Array<{ key: keyof Nutrients; label: string; unit: string; required?: boolean }> = [
  { key: 'calories', label: 'Calories', unit: 'kcal', required: true },
  { key: 'protein', label: 'Protein', unit: 'g', required: true },
  { key: 'carbs', label: 'Carbohydrates', unit: 'g', required: true },
  { key: 'fat', label: 'Fat', unit: 'g', required: true },
  { key: 'satFat', label: 'Saturated fat', unit: 'g' },
  { key: 'fiber', label: 'Fibre', unit: 'g' },
  { key: 'sugar', label: 'Sugar', unit: 'g' },
  { key: 'addedSugar', label: 'Added sugar', unit: 'g' },
  { key: 'sodium', label: 'Sodium', unit: 'mg' },
  { key: 'potassium', label: 'Potassium', unit: 'mg' },
  { key: 'cholesterol', label: 'Cholesterol', unit: 'mg' },
  { key: 'calcium', label: 'Calcium', unit: 'mg' },
  { key: 'iron', label: 'Iron', unit: 'mg' },
  { key: 'vitaminC', label: 'Vitamin C', unit: 'mg' },
]

/** Create a custom food. Values are entered per one serving, as on a label. */
export default function CreateFoodSheet({
  open,
  onClose,
  onCreate,
  initialName = '',
  initialBarcode,
}: {
  open: boolean
  onClose: () => void
  onCreate: (food: Food) => void
  initialName?: string
  initialBarcode?: string
}) {
  const toast = useToast()
  const [name, setName] = useState(initialName)
  const [brand, setBrand] = useState('')
  const [servingLabel, setServingLabel] = useState('1 serving')
  const [servingGrams, setServingGrams] = useState('')
  const [values, setValues] = useState<Record<string, string>>({})
  const [showAll, setShowAll] = useState(false)

  const set = (k: string, v: string) => setValues((s) => ({ ...s, [k]: v }))
  const num = (k: string) => Number(values[k]?.replace(',', '.')) || 0

  const reset = () => {
    setName('')
    setBrand('')
    setServingLabel('1 serving')
    setServingGrams('')
    setValues({})
    setShowAll(false)
  }

  const submit = () => {
    if (!name.trim()) {
      toast('Give the food a name first')
      return
    }
    const nutrients: Nutrients = {
      calories: num('calories'),
      protein: num('protein'),
      carbs: num('carbs'),
      fat: num('fat'),
    }
    for (const f of NUM_FIELDS) {
      if (['calories', 'protein', 'carbs', 'fat'].includes(f.key)) continue
      if (values[f.key] != null && values[f.key] !== '') {
        ;(nutrients[f.key] as number) = num(f.key)
      }
    }

    const grams = Number(servingGrams) || undefined
    const food: Food = {
      id: uid(),
      name: name.trim(),
      brand: brand.trim() || undefined,
      nutrients,
      servings: [
        { label: servingLabel.trim() || '1 serving', factor: 1, grams },
        ...(grams
          ? [
              { label: '100 g', grams: 100, factor: 100 / grams },
              { label: '1 g', grams: 1, factor: 1 / grams },
            ]
          : []),
      ],
      defaultServing: 0,
      source: 'custom',
      category: 'My Foods',
      barcode: initialBarcode,
      createdAt: Date.now(),
    }
    onCreate(food)
    reset()
  }

  const visible = showAll ? NUM_FIELDS : NUM_FIELDS.slice(0, 4)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Create a food"
      footer={
        <>
          <Button block onClick={onClose}>Cancel</Button>
          <Button variant="primary" block onClick={submit}>Save food</Button>
        </>
      }
    >
      <div className="stack">
        {initialBarcode && (
          <div className="small muted">
            Barcode <span className="num">{initialBarcode}</span> will be linked to this food.
          </div>
        )}
        <Field label="Food name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Overnight oats" autoFocus />
        </Field>
        <Field label="Brand (optional)">
          <Input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="e.g. Homemade" />
        </Field>
        <div className="grid grid--2">
          <Field label="Serving size" hint="How the numbers below are measured">
            <Input value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} placeholder="1 cup" />
          </Field>
          <Field label="Weight (g)" hint="Optional — enables per-gram logging">
            <Input
              type="number"
              inputMode="decimal"
              value={servingGrams}
              onChange={(e) => setServingGrams(e.target.value)}
              placeholder="240"
            />
          </Field>
        </div>

        <div className="divider" />
        <div className="upper muted">Nutrition per serving</div>

        <div className="grid grid--2">
          {visible.map((f) => (
            <Field key={f.key} label={`${f.label}${f.required ? '' : ' (opt.)'}`} suffix={f.unit}>
              <Input
                type="number"
                inputMode="decimal"
                value={values[f.key] ?? ''}
                onChange={(e) => set(f.key, e.target.value)}
                placeholder="0"
              />
            </Field>
          ))}
        </div>

        <Button variant="ghost" size="sm" icon={showAll ? 'chevron-down' : 'plus'} onClick={() => setShowAll((s) => !s)}>
          {showAll ? 'Show fewer fields' : 'Add micronutrients'}
        </Button>
      </div>
    </Sheet>
  )
}
