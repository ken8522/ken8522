import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import type { Food, ISODate, MealSlot } from '../lib/types'
import { MEAL_LABELS } from '../lib/types'
import { entryNutrients } from '../lib/nutrition'
import { useStore } from '../state/store'
import { BARCODE_INDEX } from '../data/foods'
import { Badge, Button, Icon, Input, Segmented, Sheet, Empty, useToast } from './ui'
import FoodDetailSheet from './FoodDetailSheet'
import CreateFoodSheet from './CreateFoodSheet'
import BarcodeScanner from './BarcodeScanner'

type Tab = 'all' | 'recent' | 'frequent' | 'mine' | 'meals'

/**
 * Ranked substring search. Exact prefix matches beat word-boundary matches,
 * which beat loose contains — so "chick" surfaces "Chicken breast" ahead of
 * "Chickpeas, cooked" only when the query genuinely favours it.
 */
function scoreFood(food: Food, q: string): number {
  const name = food.name.toLowerCase()
  const brand = (food.brand ?? '').toLowerCase()
  if (!q) return 0
  let score = -1
  if (name === q) score = 1000
  else if (name.startsWith(q)) score = 800
  else if (new RegExp(`\\b${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(name)) score = 600
  else if (name.includes(q)) score = 400
  else if (brand.includes(q)) score = 200
  else return -1

  if (food.source === 'custom') score += 80
  if (food.source === 'recipe') score += 70
  if (food.verified) score += 20
  score -= Math.min(name.length, 60) * 0.4
  return score
}

export default function FoodSearchSheet({
  open,
  onClose,
  meal,
  date,
  onMealChange,
}: {
  open: boolean
  onClose: () => void
  meal: MealSlot
  date: ISODate
  onMealChange?: (m: MealSlot) => void
}) {
  const { state, dispatch, allFoods } = useStore()
  const toast = useToast()

  const [tab, setTab] = useState<Tab>('all')
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const [selected, setSelected] = useState<Food | null>(null)
  const [creating, setCreating] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [scannedCode, setScannedCode] = useState<string | undefined>()
  const [target, setTarget] = useState({ meal, date })
  /** Multi-select mode lets several foods be added in one pass. */
  const [multi, setMulti] = useState<Food[]>([])

  useEffect(() => {
    setTarget({ meal, date })
  }, [meal, date, open])

  useEffect(() => {
    if (!open) {
      setQuery('')
      setMulti([])
      setTab('all')
    }
  }, [open])

  const byId = useMemo(() => new Map(allFoods.map((f) => [f.id, f])), [allFoods])

  const results = useMemo(() => {
    const q = deferred.trim().toLowerCase()

    if (tab === 'recent') {
      const list = state.recentFoodIds.map((id) => byId.get(id)).filter((f): f is Food => !!f)
      return q ? list.filter((f) => scoreFood(f, q) > 0) : list
    }
    if (tab === 'frequent') {
      const list = state.frequentFoodIds.map((id) => byId.get(id)).filter((f): f is Food => !!f)
      return q ? list.filter((f) => scoreFood(f, q) > 0) : list
    }
    if (tab === 'mine') {
      const list = allFoods.filter((f) => f.source === 'custom' || f.source === 'recipe')
      return q ? list.filter((f) => scoreFood(f, q) > 0) : list
    }
    if (tab === 'meals') return []

    if (!q) {
      // No query: lead with the user's own foods, then recents, then a sample.
      const recents = state.recentFoodIds.map((id) => byId.get(id)).filter((f): f is Food => !!f)
      const mine = allFoods.filter((f) => f.source === 'custom' || f.source === 'recipe')
      const seen = new Set([...recents, ...mine].map((f) => f.id))
      return [...mine, ...recents, ...allFoods.filter((f) => !seen.has(f.id))].slice(0, 60)
    }

    return allFoods
      .map((f) => ({ f, s: scoreFood(f, q) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 80)
      .map((x) => x.f)
  }, [tab, deferred, allFoods, byId, state.recentFoodIds, state.frequentFoodIds])

  const logFood = (food: Food, quantity: number, servingIndex: number) => {
    dispatch({ type: 'diary/add', date: target.date, meal: target.meal, food, quantity, servingIndex })
    toast(`${food.name} added to ${MEAL_LABELS[target.meal]}`)
    setSelected(null)
    // Return to the diary — adding several items at once is what the
    // multi-select checkmarks are for.
    onClose()
  }

  const toggleMulti = (food: Food) => {
    setMulti((m) => (m.some((f) => f.id === food.id) ? m.filter((f) => f.id !== food.id) : [...m, food]))
  }

  const addMulti = () => {
    dispatch({
      type: 'diary/addMany',
      date: target.date,
      meal: target.meal,
      items: multi.map((f) => ({ food: f, quantity: 1, servingIndex: f.defaultServing })),
    })
    toast(`${multi.length} item${multi.length === 1 ? '' : 's'} added`)
    setMulti([])
    onClose()
  }

  const handleScan = (code: string) => {
    setScanning(false)
    const dbId = BARCODE_INDEX[code]
    const custom = state.customFoods.find((f) => f.barcode === code)
    const found = custom ?? (dbId ? byId.get(dbId) : undefined)
    if (found) {
      setSelected(found)
      toast('Barcode matched')
    } else {
      setScannedCode(code)
      setCreating(true)
      toast('No match — create the food')
    }
  }

  return (
    <>
      <Sheet
        open={open && !selected && !creating && !scanning}
        onClose={onClose}
        title={`Add to ${MEAL_LABELS[target.meal]}`}
        flush
        footer={
          multi.length > 0 ? (
            <>
              <Button block onClick={() => setMulti([])}>Clear</Button>
              <Button variant="primary" block onClick={addMulti}>
                Add {multi.length} item{multi.length === 1 ? '' : 's'}
              </Button>
            </>
          ) : undefined
        }
      >
        <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="row" style={{ gap: 8 }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Icon
                name="search"
                size={17}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-faint)',
                  pointerEvents: 'none',
                }}
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search for a food"
                style={{ paddingLeft: 36 }}
                autoFocus
                aria-label="Search foods"
              />
            </div>
            <Button icon="barcode" aria-label="Scan barcode" onClick={() => setScanning(true)} />
          </div>

          {onMealChange && (
            <Segmented
              block
              value={target.meal}
              onChange={(m) => {
                setTarget((t) => ({ ...t, meal: m }))
                onMealChange(m)
              }}
              options={(['breakfast', 'lunch', 'dinner', 'snacks'] as MealSlot[]).map((m) => ({
                value: m,
                label: MEAL_LABELS[m],
              }))}
            />
          )}

          <div style={{ overflowX: 'auto', margin: '0 -16px', padding: '0 16px' }}>
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'all', label: 'All' },
                { value: 'recent', label: 'Recent' },
                { value: 'frequent', label: 'Frequent' },
                { value: 'mine', label: 'My Foods' },
                { value: 'meals', label: 'Meals' },
              ]}
            />
          </div>
        </div>

        {tab === 'meals' ? (
          <SavedMealList
            onLog={(items) => {
              dispatch({ type: 'diary/addMany', date: target.date, meal: target.meal, items })
              toast('Meal logged')
              onClose()
            }}
          />
        ) : results.length === 0 ? (
          <Empty
            icon="search"
            title={query ? `No results for “${query}”` : 'Nothing here yet'}
            hint="Create it as a custom food and it'll be one tap away next time."
            action={
              <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
                Create a food
              </Button>
            }
          />
        ) : (
          <div className="list">
            {results.map((food) => {
              const n = entryNutrients(food, 1, food.defaultServing)
              const picked = multi.some((f) => f.id === food.id)
              return (
                <div className="list__item list__item--tappable" key={food.id}>
                  <button
                    type="button"
                    className="list__main"
                    style={{ background: 'none', textAlign: 'left' }}
                    onClick={() => setSelected(food)}
                  >
                    <div className="list__name truncate">
                      {food.name}{' '}
                      {food.verified && (
                        <Icon
                          name="check"
                          size={12}
                          style={{ color: 'var(--accent)', verticalAlign: 'middle' }}
                        />
                      )}
                    </div>
                    <div className="list__meta truncate">
                      {Math.round(n.calories)} cal · {food.servings[food.defaultServing]?.label}
                      {food.brand ? ` · ${food.brand}` : ''}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={picked ? `Remove ${food.name}` : `Quick add ${food.name}`}
                    aria-pressed={picked}
                    className="btn btn--sm btn--icon"
                    style={
                      picked
                        ? { background: 'var(--brand)', borderColor: 'var(--brand)', color: '#04160f' }
                        : undefined
                    }
                    onClick={() => toggleMulti(food)}
                  >
                    <Icon name={picked ? 'check' : 'plus'} size={16} strokeWidth={2.2} />
                  </button>
                </div>
              )
            })}
            <div style={{ padding: 14 }}>
              <Button variant="outline" block icon="plus" onClick={() => setCreating(true)}>
                Create a new food
              </Button>
            </div>
          </div>
        )}
      </Sheet>

      <FoodDetailSheet
        food={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
        target={target}
        onTargetChange={setTarget}
        onSubmit={(q, s) => selected && logFood(selected, q, s)}
      />

      <CreateFoodSheet
        open={creating}
        initialName={query}
        initialBarcode={scannedCode}
        onClose={() => {
          setCreating(false)
          setScannedCode(undefined)
        }}
        onCreate={(food) => {
          dispatch({ type: 'food/create', food })
          setCreating(false)
          setScannedCode(undefined)
          setSelected(food)
          toast('Food created')
        }}
      />

      <BarcodeScanner open={scanning} onClose={() => setScanning(false)} onScan={handleScan} />
    </>
  )
}

function SavedMealList({
  onLog,
}: {
  onLog: (items: Array<{ food: Food; quantity: number; servingIndex: number }>) => void
}) {
  const { state } = useStore()

  if (!state.savedMeals.length) {
    return (
      <Empty
        icon="plate"
        title="No saved meals yet"
        hint="Log a meal in your diary, then tap ⋯ → Save as meal to reuse it in one tap."
      />
    )
  }

  return (
    <div className="list">
      {state.savedMeals.map((m) => {
        const cals = m.items.reduce(
          (s, it) => s + entryNutrients(it.food, it.quantity, it.servingIndex).calories,
          0,
        )
        return (
          <button key={m.id} type="button" className="list__item list__item--tappable" onClick={() => onLog(m.items)}>
            <div className="list__main">
              <div className="list__name truncate">{m.name}</div>
              <div className="list__meta truncate">
                {m.items.length} item{m.items.length === 1 ? '' : 's'} ·{' '}
                {m.items.map((i) => i.food.name).join(', ')}
              </div>
            </div>
            <div className="list__right">
              <div className="num" style={{ fontWeight: 700 }}>{Math.round(cals)}</div>
              <Badge>cal</Badge>
            </div>
          </button>
        )
      })}
    </div>
  )
}
