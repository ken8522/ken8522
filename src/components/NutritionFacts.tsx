import type { Nutrients } from '../lib/types'
import { macroSplit } from '../lib/nutrition'
import { Donut } from './charts'

const round = (v: number, d = 0) => {
  const f = 10 ** d
  return Math.round(v * f) / f
}

interface Line {
  key: keyof Nutrients
  label: string
  unit: string
  indent?: boolean
  bold?: boolean
  /** % Daily Value reference amount. */
  dv?: number
}

const LINES: Line[] = [
  { key: 'fat', label: 'Total Fat', unit: 'g', bold: true, dv: 78 },
  { key: 'satFat', label: 'Saturated Fat', unit: 'g', indent: true, dv: 20 },
  { key: 'transFat', label: 'Trans Fat', unit: 'g', indent: true },
  { key: 'polyFat', label: 'Polyunsaturated Fat', unit: 'g', indent: true },
  { key: 'monoFat', label: 'Monounsaturated Fat', unit: 'g', indent: true },
  { key: 'cholesterol', label: 'Cholesterol', unit: 'mg', bold: true, dv: 300 },
  { key: 'sodium', label: 'Sodium', unit: 'mg', bold: true, dv: 2300 },
  { key: 'carbs', label: 'Total Carbohydrate', unit: 'g', bold: true, dv: 275 },
  { key: 'fiber', label: 'Dietary Fibre', unit: 'g', indent: true, dv: 28 },
  { key: 'sugar', label: 'Total Sugars', unit: 'g', indent: true },
  { key: 'addedSugar', label: 'Added Sugars', unit: 'g', indent: true, dv: 50 },
  { key: 'protein', label: 'Protein', unit: 'g', bold: true, dv: 50 },
]

const MICROS: Line[] = [
  { key: 'vitaminD', label: 'Vitamin D', unit: 'µg', dv: 20 },
  { key: 'calcium', label: 'Calcium', unit: 'mg', dv: 1300 },
  { key: 'iron', label: 'Iron', unit: 'mg', dv: 18 },
  { key: 'potassium', label: 'Potassium', unit: 'mg', dv: 4700 },
  { key: 'vitaminA', label: 'Vitamin A', unit: 'µg', dv: 900 },
  { key: 'vitaminC', label: 'Vitamin C', unit: 'mg', dv: 90 },
  { key: 'magnesium', label: 'Magnesium', unit: 'mg', dv: 420 },
  { key: 'zinc', label: 'Zinc', unit: 'mg', dv: 11 },
]

function Row({ line, n }: { line: Line; n: Nutrients }) {
  const value = n[line.key]
  if (typeof value !== 'number') return null
  const dv = line.dv ? Math.round((value / line.dv) * 100) : null
  return (
    <div
      className="row row--between"
      style={{
        padding: '5px 0',
        borderTop: line.indent ? 'none' : '1px solid var(--border)',
        paddingLeft: line.indent ? 16 : 0,
        fontSize: 13.5,
      }}
    >
      <span style={{ fontWeight: line.bold ? 700 : 450 }}>
        {line.label}{' '}
        <span className="num" style={{ fontWeight: line.bold ? 450 : 450 }}>
          {round(value, value < 10 ? 1 : 0)}
          {line.unit}
        </span>
      </span>
      {dv != null && <span className="num small muted" style={{ fontWeight: 650 }}>{dv}%</span>}
    </div>
  )
}

export default function NutritionFacts({
  nutrients,
  servingLabel,
  compact,
}: {
  nutrients: Nutrients
  servingLabel?: string
  compact?: boolean
}) {
  const split = macroSplit(nutrients)
  const hasMicros = MICROS.some((m) => typeof nutrients[m.key] === 'number' && (nutrients[m.key] as number) > 0)

  return (
    <div>
      <div className="row" style={{ gap: 18, marginBottom: 14, flexWrap: 'wrap' }}>
        <Donut
          size={compact ? 104 : 126}
          thickness={compact ? 13 : 15}
          slices={[
            { label: 'Carbs', value: nutrients.carbs * 4, color: 'var(--carbs)' },
            { label: 'Fat', value: nutrients.fat * 9, color: 'var(--fat)' },
            { label: 'Protein', value: nutrients.protein * 4, color: 'var(--protein)' },
          ]}
          center={
            <>
              <div className="num" style={{ fontSize: compact ? 21 : 25, fontWeight: 800, letterSpacing: '-0.03em' }}>
                {Math.round(nutrients.calories)}
              </div>
              <div className="tiny faint" style={{ marginTop: -2 }}>kcal</div>
            </>
          }
        />
        <div className="stack stack--sm" style={{ flex: 1, minWidth: 150 }}>
          {(
            [
              ['Carbs', nutrients.carbs, split.carbs, 'var(--carbs)'],
              ['Fat', nutrients.fat, split.fat, 'var(--fat)'],
              ['Protein', nutrients.protein, split.protein, 'var(--protein)'],
            ] as const
          ).map(([label, grams, pct, color]) => (
            <div className="row" key={label} style={{ gap: 9 }}>
              <span className="dot" style={{ background: color }} />
              <span className="small" style={{ flex: 1, fontWeight: 600 }}>{label}</span>
              <span className="num small muted">{pct}%</span>
              <span className="num small" style={{ fontWeight: 700, minWidth: 46, textAlign: 'right' }}>
                {round(grams, 1)} g
              </span>
            </div>
          ))}
        </div>
      </div>

      {servingLabel && (
        <div className="small muted" style={{ marginBottom: 4 }}>
          Per {servingLabel}
        </div>
      )}

      <div style={{ borderTop: '2px solid var(--text)', paddingTop: 4 }}>
        <div className="row row--between tiny upper muted" style={{ paddingBottom: 3 }}>
          <span>Amount per serving</span>
          <span>% DV*</span>
        </div>
        {LINES.map((l) => (
          <Row key={l.key} line={l} n={nutrients} />
        ))}
      </div>

      {hasMicros && (
        <div style={{ borderTop: '2px solid var(--text)', marginTop: 10, paddingTop: 4 }}>
          {MICROS.map((l) => (
            <Row key={l.key} line={l} n={nutrients} />
          ))}
        </div>
      )}

      <p className="tiny faint" style={{ marginTop: 10, lineHeight: 1.45 }}>
        * Percent Daily Values are based on a 2,000 calorie diet. Your daily values may be
        higher or lower depending on your calorie needs.
      </p>
    </div>
  )
}
