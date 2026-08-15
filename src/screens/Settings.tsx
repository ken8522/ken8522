import { useRef, useState } from 'react'
import type { Nav } from '../App'
import { useStore } from '../state/store'
import { formatHeight, inch, cm as toCm, kg as toKg, lb } from '../lib/nutrition'
import { clearState, download, exportJSON, importJSON } from '../lib/storage'
import { diaryCSV, exerciseCSV, measurementsCSV } from '../lib/csv'
import { today } from '../lib/date'
import type { Sex, Units } from '../lib/types'
import {
  Badge,
  Button,
  Card,
  Field,
  Icon,
  Input,
  ProBadge,
  Segmented,
  Sheet,
  SettingRow,
  Switch,
  useToast,
} from '../components/ui'

const PREMIUM_FEATURES = [
  'Macro goals set by gram, not just percentage',
  'Per-meal calorie and macro targets',
  'Different calorie goals for each day of the week',
  'Full micronutrient dashboard, daily and weekly',
  'Timestamps on every food you log',
  'Intermittent fasting timer and history',
  'Weekly insights digest',
  'Export your diary, weight and workouts as CSV',
]

export default function Settings({ nav }: { nav: Nav }) {
  const { state, dispatch } = useStore()
  const toast = useToast()
  const { profile } = state
  const metric = profile.units === 'metric'
  const fileRef = useRef<HTMLInputElement>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [showPremium, setShowPremium] = useState(false)

  const patch = (v: Partial<typeof profile>) => dispatch({ type: 'profile/update', patch: v })

  const entryCount = state.diary.length
  const dayCount = new Set(state.diary.map((e) => e.date)).size

  const handleImport = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const next = importJSON(String(reader.result))
        dispatch({ type: 'state/replace', state: next })
        toast('Backup restored')
      } catch {
        toast('That file could not be read')
      }
    }
    reader.readAsText(file)
  }

  return (
    <div className="stack stack--lg">
      <h1 className="h1">Settings</h1>

      {/* ── Profile ────────────────────────────────────────────────────── */}
      <Card title="Profile" icon="settings">
        <div className="stack">
          <Field label="Name">
            <Input value={profile.name} onChange={(e) => patch({ name: e.target.value })} placeholder="Your name" />
          </Field>

          <Field label="Units">
            <Segmented
              block
              value={profile.units}
              onChange={(units: Units) => patch({ units })}
              options={[
                { value: 'metric', label: 'Metric' },
                { value: 'imperial', label: 'Imperial' },
              ]}
            />
          </Field>

          <div className="grid grid--2">
            <Field label="Sex">
              <Segmented
                block
                value={profile.sex}
                onChange={(sex: Sex) => patch({ sex })}
                options={[
                  { value: 'female', label: 'Female' },
                  { value: 'male', label: 'Male' },
                ]}
              />
            </Field>
            <Field label="Year of birth">
              <Input
                type="number"
                inputMode="numeric"
                value={profile.birthYear}
                onChange={(e) => patch({ birthYear: Number(e.target.value) })}
              />
            </Field>
          </div>

          {metric ? (
            <Field label="Height (cm)" hint={formatHeight(profile.heightCm, profile.units)}>
              <Input
                type="number"
                inputMode="decimal"
                value={Math.round(profile.heightCm)}
                onChange={(e) => patch({ heightCm: Number(e.target.value) })}
              />
            </Field>
          ) : (
            <div className="grid grid--2">
              <Field label="Height (ft)">
                <Input
                  type="number"
                  value={Math.floor(inch(profile.heightCm) / 12)}
                  onChange={(e) =>
                    patch({ heightCm: toCm(Number(e.target.value) * 12 + (inch(profile.heightCm) % 12)) })
                  }
                />
              </Field>
              <Field label="Height (in)">
                <Input
                  type="number"
                  value={Math.round(inch(profile.heightCm) % 12)}
                  onChange={(e) =>
                    patch({
                      heightCm: toCm(Math.floor(inch(profile.heightCm) / 12) * 12 + Number(e.target.value)),
                    })
                  }
                />
              </Field>
            </div>
          )}

          <Field label={`Goal weight (${metric ? 'kg' : 'lb'})`}>
            <Input
              type="number"
              inputMode="decimal"
              step="0.1"
              value={metric ? profile.goalWeightKg.toFixed(1) : lb(profile.goalWeightKg).toFixed(1)}
              onChange={(e) =>
                patch({
                  goalWeightKg: metric ? Number(e.target.value) : toKg(Number(e.target.value)),
                })
              }
            />
          </Field>

          <Button block icon="target" onClick={() => nav.go('goals')}>
            Calorie and macro goals
          </Button>
        </div>
      </Card>

      {/* ── Premium ────────────────────────────────────────────────────── */}
      <Card
        title={
          <span className="row" style={{ gap: 7 }}>
            Premium {profile.premium && <Badge tone="good">active</Badge>}
          </span>
        }
        icon="sparkle"
      >
        <div className="stack">
          <SettingRow
            title="Premium features"
            desc={profile.premium ? 'All advanced features are unlocked.' : 'Currently locked.'}
          >
            <Switch
              checked={profile.premium}
              onChange={(v) => {
                patch({ premium: v })
                toast(v ? 'Premium unlocked' : 'Premium turned off')
              }}
              label="Premium features"
            />
          </SettingRow>
          <Button block variant="ghost" icon="info" onClick={() => setShowPremium(true)}>
            What’s included
          </Button>
        </div>
      </Card>

      {/* ── Diary preferences ──────────────────────────────────────────── */}
      <Card title="Diary" icon="diary">
        <SettingRow
          title="Net calories"
          desc="Add exercise calories back to your daily budget."
        >
          <Switch
            checked={profile.exerciseAdjustsGoal}
            onChange={(v) => patch({ exerciseAdjustsGoal: v })}
            label="Net calories"
          />
        </SettingRow>
        <div className="divider" />
        <SettingRow title="Food timestamps" desc="Show the time next to each diary entry." pro>
          <Switch
            checked={profile.premium}
            onChange={(v) => patch({ premium: v })}
            label="Food timestamps"
          />
        </SettingRow>
      </Card>

      {/* ── Data ───────────────────────────────────────────────────────── */}
      <Card
        title={
          <span className="row" style={{ gap: 7 }}>
            Your data <ProBadge />
          </span>
        }
        icon="download"
      >
        <div className="stack">
          <div className="row" style={{ gap: 20 }}>
            <div>
              <div className="num" style={{ fontWeight: 800, fontSize: 20 }}>{entryCount}</div>
              <div className="tiny muted">diary entries</div>
            </div>
            <div>
              <div className="num" style={{ fontWeight: 800, fontSize: 20 }}>{dayCount}</div>
              <div className="tiny muted">days tracked</div>
            </div>
            <div>
              <div className="num" style={{ fontWeight: 800, fontSize: 20 }}>{state.weights.length}</div>
              <div className="tiny muted">weigh-ins</div>
            </div>
          </div>

          <div className="divider" />

          <div className="grid grid--2">
            <Button
              icon="download"
              disabled={!profile.premium || entryCount === 0}
              onClick={() => {
                download(`nutritrack-diary-${today()}.csv`, diaryCSV(state), 'text/csv')
                toast('Diary exported')
              }}
            >
              Diary CSV
            </Button>
            <Button
              icon="download"
              disabled={!profile.premium || state.weights.length === 0}
              onClick={() => {
                download(`nutritrack-measurements-${today()}.csv`, measurementsCSV(state), 'text/csv')
                toast('Measurements exported')
              }}
            >
              Measurements CSV
            </Button>
            <Button
              icon="download"
              disabled={!profile.premium || state.exercises.length === 0}
              onClick={() => {
                download(`nutritrack-exercise-${today()}.csv`, exerciseCSV(state), 'text/csv')
                toast('Workouts exported')
              }}
            >
              Exercise CSV
            </Button>
            <Button
              icon="download"
              onClick={() => {
                download(`nutritrack-backup-${today()}.json`, exportJSON(state), 'application/json')
                toast('Backup saved')
              }}
            >
              Full backup
            </Button>
          </div>

          {!profile.premium && (
            <div className="tiny warn">CSV export needs Premium. Full JSON backup is always available.</div>
          )}

          <Button
            icon="upload"
            block
            variant="outline"
            onClick={() => fileRef.current?.click()}
          >
            Restore from backup
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleImport(file)
              e.target.value = ''
            }}
          />
        </div>
      </Card>

      {/* ── Danger zone ────────────────────────────────────────────────── */}
      <Card title="Reset" icon="trash">
        <div className="stack stack--sm">
          <div className="small muted">
            Erases every food entry, weigh-in, recipe and setting on this device. Export a backup
            first if you might want it back.
          </div>
          <Button variant="danger" block icon="trash" onClick={() => setConfirmReset(true)}>
            Delete all data
          </Button>
        </div>
      </Card>

      <div className="center tiny faint stack stack--sm">
        <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
          <Icon name="lock" size={12} />
          <span>Everything stays in this browser. Nothing is uploaded anywhere.</span>
        </div>
        <div>NutriTrack Pro v1.0</div>
      </div>

      {/* ── Sheets ─────────────────────────────────────────────────────── */}
      <Sheet open={showPremium} onClose={() => setShowPremium(false)} title="Premium features">
        <ul className="stack stack--sm">
          {PREMIUM_FEATURES.map((f) => (
            <li key={f} className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
              <Icon name="check" size={16} style={{ color: 'var(--brand)', flex: 'none', marginTop: 3 }} />
              <span className="small">{f}</span>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Delete all data?"
        footer={
          <>
            <Button block onClick={() => setConfirmReset(false)}>Cancel</Button>
            <Button
              variant="danger"
              block
              onClick={() => {
                clearState()
                dispatch({ type: 'state/reset' })
                setConfirmReset(false)
                toast('All data deleted')
              }}
            >
              Delete everything
            </Button>
          </>
        }
      >
        <p className="small">
          This removes {entryCount} diary entries, {state.weights.length} weigh-ins,{' '}
          {state.recipes.length} recipes and your profile. It cannot be undone.
        </p>
      </Sheet>
    </div>
  )
}
