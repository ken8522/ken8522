import { useCallback, useEffect, useMemo, useState } from 'react'
import { StoreProvider, useStore } from './state/store'
import { ToastProvider, useTheme, Icon, LogoMark, Button, type IconName } from './components/ui'
import { today } from './lib/date'
import type { ISODate, MealSlot } from './lib/types'

import Onboarding from './screens/Onboarding'
import Dashboard from './screens/Dashboard'
import Diary from './screens/Diary'
import ExerciseScreen from './screens/Exercise'
import Progress from './screens/Progress'
import NutritionScreen from './screens/Nutrition'
import MoreScreen from './screens/More'
import Goals from './screens/Goals'
import Recipes from './screens/Recipes'
import SavedMeals from './screens/SavedMeals'
import Fasting from './screens/Fasting'
import Settings from './screens/Settings'
import Insights from './screens/Insights'
import QuickAddSheet from './components/QuickAddSheet'

export type Route =
  | 'dashboard'
  | 'diary'
  | 'exercise'
  | 'progress'
  | 'nutrition'
  | 'more'
  | 'goals'
  | 'recipes'
  | 'meals'
  | 'fasting'
  | 'settings'
  | 'insights'

export interface Nav {
  go: (route: Route) => void
  route: Route
  date: ISODate
  setDate: (d: ISODate) => void
  /** Opens the diary on a specific meal with the food search sheet up. */
  openLog: (meal?: MealSlot, date?: ISODate) => void
}

const TABS: Array<{ route: Route; label: string; icon: IconName }> = [
  { route: 'dashboard', label: 'Home', icon: 'home' },
  { route: 'diary', label: 'Diary', icon: 'diary' },
  { route: 'progress', label: 'Progress', icon: 'progress' },
  { route: 'more', label: 'More', icon: 'more' },
]

const TITLES: Partial<Record<Route, string>> = {
  goals: 'Goals',
  recipes: 'Recipes',
  meals: 'Saved Meals',
  fasting: 'Fasting',
  settings: 'Settings',
  nutrition: 'Nutrition',
  insights: 'Insights',
  exercise: 'Exercise',
}

function Shell() {
  const { state } = useStore()
  const [theme, setTheme] = useTheme()
  const [route, setRoute] = useState<Route>('dashboard')
  const [date, setDate] = useState<ISODate>(today())
  const [quickAdd, setQuickAdd] = useState(false)
  const [pendingMeal, setPendingMeal] = useState<MealSlot | null>(null)

  const go = useCallback((r: Route) => {
    setRoute(r)
    window.scrollTo({ top: 0 })
  }, [])

  const openLog = useCallback(
    (meal: MealSlot = 'breakfast', d?: ISODate) => {
      if (d) setDate(d)
      setPendingMeal(meal)
      setRoute('diary')
      window.scrollTo({ top: 0 })
    },
    [],
  )

  const nav = useMemo<Nav>(
    () => ({ go, route, date, setDate, openLog }),
    [go, route, date, openLog],
  )

  // Keep the diary in sync with the calendar rolling over at midnight.
  useEffect(() => {
    const id = setInterval(() => {
      if (date !== today() && route === 'dashboard') setDate(today())
    }, 60_000)
    return () => clearInterval(id)
  }, [date, route])

  if (!state.profile.onboarded) return <Onboarding />

  const back = TITLES[route] && !TABS.some((t) => t.route === route)

  return (
    <div className="app">
      <header className="topbar">
        {back ? (
          <>
            <Button variant="ghost" icon="chevron-left" aria-label="Back" onClick={() => go('more')} />
            <div className="topbar__brand">{TITLES[route]}</div>
          </>
        ) : (
          <div className="topbar__brand">
            <LogoMark />
            NutriTrack <span style={{ color: 'var(--brand)' }}>Pro</span>
          </div>
        )}
        <div className="topbar__spacer" />
        <Button
          variant="ghost"
          icon={theme === 'dark' ? 'sun' : 'moon'}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        />
      </header>

      <main className="page">
        {route === 'dashboard' && <Dashboard nav={nav} />}
        {route === 'diary' && (
          <Diary nav={nav} autoOpenMeal={pendingMeal} onAutoOpened={() => setPendingMeal(null)} />
        )}
        {route === 'exercise' && <ExerciseScreen nav={nav} />}
        {route === 'progress' && <Progress nav={nav} />}
        {route === 'nutrition' && <NutritionScreen nav={nav} />}
        {route === 'insights' && <Insights nav={nav} />}
        {route === 'more' && <MoreScreen nav={nav} />}
        {route === 'goals' && <Goals nav={nav} />}
        {route === 'recipes' && <Recipes nav={nav} />}
        {route === 'meals' && <SavedMeals nav={nav} />}
        {route === 'fasting' && <Fasting nav={nav} />}
        {route === 'settings' && <Settings nav={nav} />}
      </main>

      <nav className="nav" aria-label="Primary">
        {TABS.slice(0, 2).map((t) => (
          <NavItem key={t.route} tab={t} active={route === t.route} onClick={() => go(t.route)} />
        ))}
        <button
          type="button"
          className="nav__center"
          aria-label="Quick add"
          onClick={() => setQuickAdd(true)}
        >
          <Icon name="plus" size={24} strokeWidth={2.4} />
        </button>
        {TABS.slice(2).map((t) => (
          <NavItem key={t.route} tab={t} active={route === t.route} onClick={() => go(t.route)} />
        ))}
      </nav>

      <QuickAddSheet open={quickAdd} onClose={() => setQuickAdd(false)} nav={nav} />
    </div>
  )
}

function NavItem({
  tab,
  active,
  onClick,
}: {
  tab: { route: Route; label: string; icon: IconName }
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className="nav__item"
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
    >
      <Icon name={tab.icon} size={21} />
      {tab.label}
    </button>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <Shell />
      </ToastProvider>
    </StoreProvider>
  )
}
