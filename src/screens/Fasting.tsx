import { useEffect, useMemo, useState } from 'react'
import type { Nav } from '../App'
import { useStore } from '../state/store'
import { formatDuration, formatTime, formatShort, toISO } from '../lib/date'
import { Badge, Button, Card, Empty, Field, ProGate, Select, useToast } from '../components/ui'
import { Ring } from '../components/charts'

const PRESETS = [
  { hours: 12, label: '12:12', desc: 'Gentle overnight fast' },
  { hours: 14, label: '14:10', desc: 'A common starting point' },
  { hours: 16, label: '16:8', desc: 'The most popular protocol' },
  { hours: 18, label: '18:6', desc: 'A tighter eating window' },
  { hours: 20, label: '20:4', desc: 'Warrior-style, one main meal' },
  { hours: 24, label: '24 h', desc: 'A full day, dinner to dinner' },
]

export default function Fasting({ nav }: { nav: Nav }) {
  const { state, dispatch } = useStore()
  const toast = useToast()
  const { profile } = state

  const active = state.fasting.find((f) => !f.endedAt)
  const [, force] = useState(0)
  const [target, setTarget] = useState(profile.fastingTargetHours)

  // Tick once a second only while a fast is running.
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => force((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [active])

  const history = useMemo(
    () => state.fasting.filter((f) => f.endedAt).slice(-20).reverse(),
    [state.fasting],
  )

  const stats = useMemo(() => {
    const done = state.fasting.filter((f) => f.endedAt)
    if (!done.length) return null
    const durations = done.map((f) => (f.endedAt! - f.startedAt) / 3600000)
    const completed = done.filter((f) => (f.endedAt! - f.startedAt) / 3600000 >= f.targetHours).length
    return {
      count: done.length,
      avg: durations.reduce((a, b) => a + b, 0) / durations.length,
      longest: Math.max(...durations),
      completed,
    }
  }, [state.fasting])

  if (!profile.premium) {
    return (
      <Card>
        <ProGate
          feature="The fasting timer"
          onUpgrade={() => dispatch({ type: 'profile/update', patch: { premium: true } })}
        />
      </Card>
    )
  }

  const elapsedMs = active ? Date.now() - active.startedAt : 0
  const elapsedH = elapsedMs / 3600000
  const goalReached = active ? elapsedH >= active.targetHours : false
  const endsAt = active ? active.startedAt + active.targetHours * 3600000 : 0

  return (
    <div className="stack stack--lg">
      <div>
        <h1 className="h1">Fasting</h1>
        <div className="small muted">
          {active ? 'Fast in progress' : 'Start a timer to track your eating window.'}
        </div>
      </div>

      <Card>
        <div className="stack" style={{ alignItems: 'center' }}>
          <Ring
            value={Math.min(elapsedH, active?.targetHours ?? target)}
            max={active?.targetHours ?? target}
            size={210}
            thickness={15}
            color={goalReached ? 'var(--good)' : 'var(--brand)'}
          >
            <div className="big-num" style={{ fontSize: 32 }}>
              {active ? formatDuration(elapsedMs) : `${target}h`}
            </div>
            <div className="tiny muted">
              {active ? `of ${active.targetHours}h target` : 'ready to start'}
            </div>
            {goalReached && (
              <div style={{ marginTop: 6 }}>
                <Badge tone="good">Goal reached</Badge>
              </div>
            )}
          </Ring>

          {active ? (
            <>
              <div className="row" style={{ gap: 22, marginTop: 4 }}>
                <div className="center">
                  <div className="num" style={{ fontWeight: 700 }}>{formatTime(active.startedAt)}</div>
                  <div className="tiny muted">started</div>
                </div>
                <div className="center">
                  <div className="num" style={{ fontWeight: 700 }}>{formatTime(endsAt)}</div>
                  <div className="tiny muted">target end</div>
                </div>
              </div>
              <Button
                variant={goalReached ? 'primary' : 'outline'}
                size="lg"
                block
                icon="check"
                onClick={() => {
                  dispatch({ type: 'fasting/stop' })
                  toast(goalReached ? 'Fast completed' : 'Fast ended early')
                }}
              >
                End fast
              </Button>
            </>
          ) : (
            <>
              <Field label="Fasting protocol">
                <Select value={target} onChange={(e) => setTarget(Number(e.target.value))}>
                  {PRESETS.map((p) => (
                    <option key={p.hours} value={p.hours}>
                      {p.label} — {p.desc}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button
                variant="primary"
                size="lg"
                block
                icon="timer"
                onClick={() => {
                  dispatch({ type: 'fasting/start', targetHours: target })
                  dispatch({ type: 'profile/update', patch: { fastingTargetHours: target } })
                  toast(`${target}-hour fast started`)
                }}
              >
                Start {target}-hour fast
              </Button>
            </>
          )}
        </div>
      </Card>

      {!active && (
        <div className="grid grid--3">
          {PRESETS.map((p) => (
            <button
              key={p.hours}
              type="button"
              className="card"
              style={{
                padding: 13,
                textAlign: 'left',
                borderColor: target === p.hours ? 'var(--brand)' : undefined,
              }}
              onClick={() => setTarget(p.hours)}
            >
              <div className="h3">{p.label}</div>
              <div className="tiny muted">{p.desc}</div>
            </button>
          ))}
        </div>
      )}

      {stats && (
        <Card title="Your fasting history" icon="chart">
          <div className="grid grid--4">
            <Stat label="Fasts" value={String(stats.count)} />
            <Stat label="Completed" value={`${stats.completed}/${stats.count}`} />
            <Stat label="Average" value={`${stats.avg.toFixed(1)}h`} />
            <Stat label="Longest" value={`${stats.longest.toFixed(1)}h`} />
          </div>
        </Card>
      )}

      <Card title="Recent fasts" icon="clock" flush>
        {history.length === 0 ? (
          <Empty icon="timer" title="No completed fasts yet" />
        ) : (
          <div className="list">
            {history.map((f) => {
              const hours = (f.endedAt! - f.startedAt) / 3600000
              const hit = hours >= f.targetHours
              return (
                <div className="list__item" key={f.id}>
                  <div className="list__main">
                    <div className="list__name">{formatShort(toISO(new Date(f.startedAt)))}</div>
                    <div className="list__meta">
                      {formatTime(f.startedAt)} → {formatTime(f.endedAt!)} · {f.targetHours}h target
                    </div>
                  </div>
                  <div className="list__right">
                    <div className="num" style={{ fontWeight: 700 }}>{hours.toFixed(1)}h</div>
                    <Badge tone={hit ? 'good' : 'warn'}>{hit ? 'hit' : 'short'}</Badge>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="trash"
                    aria-label="Delete fast"
                    onClick={() => dispatch({ type: 'fasting/remove', id: f.id })}
                  />
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Button block onClick={() => nav.go('more')}>
        Done
      </Button>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="num" style={{ fontSize: 19, fontWeight: 800 }}>{value}</div>
      <div className="tiny muted">{label}</div>
    </div>
  )
}
