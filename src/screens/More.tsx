import type { Nav, Route } from '../App'
import { useStore } from '../state/store'
import { currentStreak } from '../state/selectors'
import { formatWeight } from '../lib/nutrition'
import { Button, Card, Icon, ProBadge, type IconName } from '../components/ui'

interface Item {
  route: Route
  icon: IconName
  label: string
  desc: string
  pro?: boolean
}

const GROUPS: Array<{ heading: string; items: Item[] }> = [
  {
    heading: 'Plan',
    items: [
      { route: 'goals', icon: 'target', label: 'Goals', desc: 'Calories, macros and per-meal targets', pro: true },
      { route: 'nutrition', icon: 'chart', label: 'Nutrition', desc: 'Full micronutrient dashboard', pro: true },
      { route: 'insights', icon: 'sparkle', label: 'Insights', desc: 'Your weekly digest', pro: true },
    ],
  },
  {
    heading: 'Food',
    items: [
      { route: 'recipes', icon: 'book', label: 'Recipes', desc: 'Build recipes and log by the serving' },
      { route: 'meals', icon: 'plate', label: 'Saved meals', desc: 'Log a whole meal in one tap' },
    ],
  },
  {
    heading: 'Activity',
    items: [
      { route: 'exercise', icon: 'dumbbell', label: 'Exercise', desc: 'Cardio and strength logging' },
      { route: 'fasting', icon: 'timer', label: 'Fasting', desc: 'Intermittent fasting timer', pro: true },
    ],
  },
  {
    heading: 'App',
    items: [{ route: 'settings', icon: 'settings', label: 'Settings', desc: 'Units, data, account' }],
  },
]

export default function MoreScreen({ nav }: { nav: Nav }) {
  const { state } = useStore()
  const { profile } = state
  const streak = currentStreak(state)
  const current = state.weights.at(-1)?.weightKg ?? profile.startWeightKg

  return (
    <div className="stack stack--lg">
      <Card>
        <div className="row" style={{ gap: 14 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 'var(--r-pill)',
              background: 'var(--brand)',
              color: '#04160f',
              display: 'grid',
              placeItems: 'center',
              fontSize: 21,
              fontWeight: 800,
              flex: 'none',
            }}
          >
            {(profile.name || 'You').charAt(0).toUpperCase()}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="row" style={{ gap: 7 }}>
              <span className="h2 truncate">{profile.name || 'Your profile'}</span>
              {profile.premium && <ProBadge />}
            </div>
            <div className="small muted">
              {formatWeight(current, profile.units)} · goal {formatWeight(profile.goalWeightKg, profile.units)}
              {streak > 0 && ` · ${streak} day streak`}
            </div>
          </div>
          <Button size="sm" icon="edit" aria-label="Edit profile" onClick={() => nav.go('settings')} />
        </div>
      </Card>

      {!profile.premium && (
        <Card>
          <div className="stack stack--sm">
            <div className="row" style={{ gap: 8 }}>
              <Icon name="sparkle" size={19} style={{ color: 'var(--warn)' }} />
              <span className="h3">Unlock Premium</span>
            </div>
            <div className="small muted">
              Macro goals by gram, per-meal targets, the full nutrient dashboard, food timestamps,
              fasting and data export.
            </div>
            <Button variant="primary" block onClick={() => nav.go('settings')}>
              See what’s included
            </Button>
          </div>
        </Card>
      )}

      {GROUPS.map((group) => (
        <Card key={group.heading} title={group.heading} flush>
          <div className="list">
            {group.items.map((item) => (
              <button
                key={item.route}
                type="button"
                className="list__item list__item--tappable"
                onClick={() => nav.go(item.route)}
              >
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 'var(--r-sm)',
                    background: 'var(--surface-2)',
                    display: 'grid',
                    placeItems: 'center',
                    color: 'var(--brand)',
                    flex: 'none',
                  }}
                >
                  <Icon name={item.icon} size={18} />
                </span>
                <div className="list__main">
                  <div className="row" style={{ gap: 7 }}>
                    <span className="list__name">{item.label}</span>
                    {item.pro && <ProBadge />}
                  </div>
                  <div className="list__meta truncate">{item.desc}</div>
                </div>
                <Icon name="chevron-right" size={17} style={{ color: 'var(--text-faint)' }} />
              </button>
            ))}
          </div>
        </Card>
      ))}

      <p className="tiny faint center">
        NutriTrack Pro · all data is stored locally on this device
      </p>
    </div>
  )
}
