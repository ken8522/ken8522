import { useMemo, useState } from 'react'
import type { Nav } from '../App'
import { useStore } from '../state/store'
import type { Food, Recipe, RecipeIngredient } from '../lib/types'
import { entryNutrients, scaleNutrients, sumNutrients } from '../lib/nutrition'
import { uid } from '../lib/storage'
import {
  Button,
  Card,
  Empty,
  Field,
  Icon,
  Input,
  Sheet,
  Textarea,
  useToast,
} from '../components/ui'
import NutritionFacts from '../components/NutritionFacts'
import FoodDetailSheet from '../components/FoodDetailSheet'

export default function Recipes({ nav }: { nav: Nav }) {
  const { state, dispatch } = useStore()
  const toast = useToast()
  const [editing, setEditing] = useState<Recipe | null>(null)
  const [viewing, setViewing] = useState<Recipe | null>(null)

  const blank = (): Recipe => ({
    id: uid(),
    name: '',
    servings: 4,
    ingredients: [],
    createdAt: Date.now(),
  })

  return (
    <div className="stack stack--lg">
      <div className="row row--between">
        <div>
          <h1 className="h1">Recipes</h1>
          <div className="small muted">Build it once, then log it by the serving.</div>
        </div>
        <Button variant="primary" size="sm" icon="plus" onClick={() => setEditing(blank())}>
          New
        </Button>
      </div>

      {state.recipes.length === 0 ? (
        <Card>
          <Empty
            icon="book"
            title="No recipes yet"
            hint="Add the ingredients once and NutriTrack works out the per-serving nutrition for you."
            action={
              <Button variant="primary" icon="plus" onClick={() => setEditing(blank())}>
                Create a recipe
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid--auto">
          {state.recipes.map((r) => {
            const total = sumNutrients(
              r.ingredients.map((i) => entryNutrients(i.food, i.quantity, i.servingIndex)),
            )
            const per = total.calories / Math.max(r.servings, 1)
            return (
              <Card key={r.id}>
                <button
                  type="button"
                  style={{ textAlign: 'left', width: '100%', background: 'none' }}
                  onClick={() => setViewing(r)}
                >
                  <div className="h3 truncate">{r.name || 'Untitled recipe'}</div>
                  <div className="small muted" style={{ marginTop: 2 }}>
                    {r.ingredients.length} ingredient{r.ingredients.length === 1 ? '' : 's'} ·{' '}
                    {r.servings} serving{r.servings === 1 ? '' : 's'}
                  </div>
                  <div className="row" style={{ gap: 14, marginTop: 12 }}>
                    <div>
                      <div className="num" style={{ fontWeight: 800, fontSize: 20 }}>
                        {Math.round(per)}
                      </div>
                      <div className="tiny muted">cal / serving</div>
                    </div>
                    <div className="tiny muted num">
                      {Math.round(total.protein / r.servings)}p ·{' '}
                      {Math.round(total.carbs / r.servings)}c ·{' '}
                      {Math.round(total.fat / r.servings)}f
                    </div>
                  </div>
                </button>
                <div className="row" style={{ gap: 8, marginTop: 12 }}>
                  <Button size="sm" block icon="edit" onClick={() => setEditing(r)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    block
                    variant="primary"
                    icon="plus"
                    onClick={() => nav.openLog()}
                  >
                    Log
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <RecipeEditor
        recipe={editing}
        onClose={() => setEditing(null)}
        onSave={(r) => {
          dispatch({ type: 'recipe/save', recipe: r })
          toast('Recipe saved')
          setEditing(null)
        }}
        onDelete={(id) => {
          dispatch({ type: 'recipe/remove', id })
          toast('Recipe deleted')
          setEditing(null)
        }}
      />

      <RecipeViewer
        recipe={viewing}
        onClose={() => setViewing(null)}
        onEdit={(r) => {
          setViewing(null)
          setEditing(r)
        }}
      />
    </div>
  )
}

/* ── Editor ───────────────────────────────────────────────────────────── */
function RecipeEditor({
  recipe,
  onClose,
  onSave,
  onDelete,
}: {
  recipe: Recipe | null
  onClose: () => void
  onSave: (r: Recipe) => void
  onDelete: (id: string) => void
}) {
  const { allFoods } = useStore()
  const toast = useToast()
  const [draft, setDraft] = useState<Recipe | null>(recipe)
  const [picking, setPicking] = useState(false)
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<Food | null>(null)

  // Reset local state whenever a different recipe is opened.
  if (recipe && draft?.id !== recipe.id) setDraft(recipe)
  if (!recipe || !draft) return null

  const total = sumNutrients(
    draft.ingredients.map((i) => entryNutrients(i.food, i.quantity, i.servingIndex)),
  )
  const perServing = draft.servings > 0 ? draft.servings : 1

  const results = query.trim()
    ? allFoods
        .filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase()))
        .slice(0, 40)
    : allFoods.slice(0, 40)

  const addIngredient = (food: Food, quantity: number, servingIndex: number) => {
    const ing: RecipeIngredient = { id: uid(), foodId: food.id, food, quantity, servingIndex }
    setDraft({ ...draft, ingredients: [...draft.ingredients, ing] })
    setChosen(null)
    setPicking(false)
    setQuery('')
  }

  return (
    <>
      <Sheet
        open={!picking && !chosen}
        onClose={onClose}
        title={recipe.name ? 'Edit recipe' : 'New recipe'}
        wide
        footer={
          <>
            {recipe.name && (
              <Button variant="danger" icon="trash" aria-label="Delete recipe" onClick={() => onDelete(draft.id)} />
            )}
            <Button
              variant="primary"
              block
              disabled={!draft.name.trim() || draft.ingredients.length === 0}
              onClick={() => onSave(draft)}
            >
              Save recipe
            </Button>
          </>
        }
      >
        <div className="stack">
          <Field label="Recipe name">
            <Input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="e.g. Weeknight chilli"
              autoFocus
            />
          </Field>

          <div className="grid grid--2">
            <Field label="Servings" hint="How many portions the whole recipe makes">
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                value={draft.servings}
                onChange={(e) => setDraft({ ...draft, servings: Math.max(1, Number(e.target.value)) })}
              />
            </Field>
            <Field label="Source URL (optional)">
              <Input
                value={draft.sourceUrl ?? ''}
                onChange={(e) => setDraft({ ...draft, sourceUrl: e.target.value })}
                placeholder="https://"
              />
            </Field>
          </div>

          <div className="row row--between">
            <span className="upper muted">Ingredients</span>
            <Button size="sm" icon="plus" onClick={() => setPicking(true)}>
              Add
            </Button>
          </div>

          {draft.ingredients.length === 0 ? (
            <Empty icon="plate" title="No ingredients yet" hint="Add at least one to save." />
          ) : (
            <div className="list">
              {draft.ingredients.map((ing) => {
                const n = entryNutrients(ing.food, ing.quantity, ing.servingIndex)
                return (
                  <div className="list__item" key={ing.id}>
                    <div className="list__main">
                      <div className="list__name truncate">{ing.food.name}</div>
                      <div className="list__meta">
                        {ing.quantity} × {ing.food.servings[ing.servingIndex]?.label}
                      </div>
                    </div>
                    <div className="list__right">
                      <div className="num small" style={{ fontWeight: 650 }}>
                        {Math.round(n.calories)} cal
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon="trash"
                      aria-label={`Remove ${ing.food.name}`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          ingredients: draft.ingredients.filter((x) => x.id !== ing.id),
                        })
                      }
                    />
                  </div>
                )
              })}
            </div>
          )}

          <Field label="Directions (optional)">
            <Textarea
              value={draft.directions ?? ''}
              onChange={(e) => setDraft({ ...draft, directions: e.target.value })}
              placeholder="Method, oven temperature, notes…"
            />
          </Field>

          {draft.ingredients.length > 0 && (
            <>
              <div className="divider" />
              <div className="upper muted">Per serving ({draft.servings} servings)</div>
              <div className="row" style={{ gap: 18, flexWrap: 'wrap' }}>
                {(
                  [
                    ['Calories', total.calories / perServing, ''],
                    ['Protein', total.protein / perServing, 'g'],
                    ['Carbs', total.carbs / perServing, 'g'],
                    ['Fat', total.fat / perServing, 'g'],
                  ] as const
                ).map(([label, value, unit]) => (
                  <div key={label}>
                    <div className="num" style={{ fontWeight: 800, fontSize: 19 }}>
                      {Math.round(value)}
                      {unit}
                    </div>
                    <div className="tiny muted">{label}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </Sheet>

      {/* Ingredient picker */}
      <Sheet open={picking && !chosen} onClose={() => setPicking(false)} title="Add ingredient" flush>
        <div style={{ padding: '12px 16px' }}>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search foods"
            autoFocus
            aria-label="Search foods"
          />
        </div>
        <div className="list">
          {results.map((f) => (
            <button
              key={f.id}
              type="button"
              className="list__item list__item--tappable"
              onClick={() => setChosen(f)}
            >
              <div className="list__main">
                <div className="list__name truncate">{f.name}</div>
                <div className="list__meta truncate">
                  {Math.round(f.nutrients.calories)} cal · {f.servings[f.defaultServing]?.label}
                </div>
              </div>
              <Icon name="chevron-right" size={17} style={{ color: 'var(--text-faint)' }} />
            </button>
          ))}
          {results.length === 0 && <Empty icon="search" title="No matches" />}
        </div>
      </Sheet>

      <FoodDetailSheet
        food={chosen}
        open={!!chosen}
        onClose={() => setChosen(null)}
        showMealPicker={false}
        submitLabel="Add to recipe"
        onSubmit={(q, s) => {
          if (!chosen) return
          addIngredient(chosen, q, s)
          toast('Ingredient added')
        }}
      />
    </>
  )
}

/* ── Viewer ───────────────────────────────────────────────────────────── */
function RecipeViewer({
  recipe,
  onClose,
  onEdit,
}: {
  recipe: Recipe | null
  onClose: () => void
  onEdit: (r: Recipe) => void
}) {
  const total = useMemo(
    () =>
      recipe
        ? sumNutrients(recipe.ingredients.map((i) => entryNutrients(i.food, i.quantity, i.servingIndex)))
        : null,
    [recipe],
  )

  if (!recipe || !total) return null

  const servings = Math.max(recipe.servings, 1)
  const per = scaleNutrients(total, 1 / servings)

  return (
    <Sheet
      open
      onClose={onClose}
      title={recipe.name}
      footer={
        <Button variant="primary" block icon="edit" onClick={() => onEdit(recipe)}>
          Edit recipe
        </Button>
      }
    >
      <div className="stack">
        <div className="small muted">
          Makes {recipe.servings} serving{recipe.servings === 1 ? '' : 's'}
          {recipe.sourceUrl && (
            <>
              {' · '}
              <a href={recipe.sourceUrl} target="_blank" rel="noreferrer noopener">
                source
              </a>
            </>
          )}
        </div>

        <div className="upper muted">Ingredients</div>
        <ul className="stack stack--sm">
          {recipe.ingredients.map((i) => (
            <li key={i.id} className="row row--between small">
              <span className="truncate">{i.food.name}</span>
              <span className="muted num" style={{ flex: 'none', marginLeft: 12 }}>
                {i.quantity} × {i.food.servings[i.servingIndex]?.label}
              </span>
            </li>
          ))}
        </ul>

        {recipe.directions && (
          <>
            <div className="upper muted">Directions</div>
            <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{recipe.directions}</p>
          </>
        )}

        <div className="divider" />
        <NutritionFacts nutrients={per} servingLabel="1 serving" compact />
      </div>
    </Sheet>
  )
}
