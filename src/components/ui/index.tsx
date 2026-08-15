import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'
import { Icon, type IconName } from './Icon'

export { Icon, LogoMark } from './Icon'
export type { IconName } from './Icon'

/* ── Card ──────────────────────────────────────────────────────────────── */
export function Card({
  title,
  icon,
  action,
  children,
  flush,
  className = '',
}: {
  title?: ReactNode
  icon?: IconName
  action?: ReactNode
  children?: ReactNode
  flush?: boolean
  className?: string
}) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <header className="card__head">
          {icon && <Icon name={icon} size={17} style={{ color: 'var(--text-muted)' }} />}
          <h2 className="card__title">{title}</h2>
          <div className="spacer" />
          {action}
        </header>
      )}
      <div className={`card__body ${flush ? 'card__body--flush' : ''}`}>{children}</div>
    </section>
  )
}

/* ── Button ────────────────────────────────────────────────────────────── */
type Variant = 'default' | 'primary' | 'ghost' | 'outline' | 'danger'

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md' | 'lg'
  block?: boolean
  icon?: IconName
}

export function Button({
  variant = 'default',
  size = 'md',
  block,
  icon,
  children,
  className = '',
  ...rest
}: BtnProps) {
  const cls = [
    'btn',
    variant !== 'default' && `btn--${variant}`,
    size !== 'md' && `btn--${size}`,
    block && 'btn--block',
    !children && icon && 'btn--icon',
    className,
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <button type="button" className={cls} {...rest}>
      {icon && <Icon name={icon} size={size === 'sm' ? 15 : 17} />}
      {children}
    </button>
  )
}

/* ── Badge ─────────────────────────────────────────────────────────────── */
export function Badge({
  children,
  tone,
}: {
  children: ReactNode
  tone?: 'pro' | 'verified' | 'good' | 'warn' | 'bad'
}) {
  return <span className={`badge ${tone ? `badge--${tone}` : ''}`}>{children}</span>
}

export function ProBadge() {
  return (
    <span className="badge badge--pro">
      <Icon name="sparkle" size={10} filled /> PRO
    </span>
  )
}

/* ── Form fields ───────────────────────────────────────────────────────── */
export function Field({
  label,
  hint,
  children,
  suffix,
}: {
  label?: ReactNode
  hint?: ReactNode
  children: ReactNode
  suffix?: ReactNode
}) {
  return (
    <label className="field">
      {label && <span className="field__label">{label}</span>}
      {suffix ? (
        <div className="row" style={{ gap: 8 }}>
          <div style={{ flex: 1 }}>{children}</div>
          <span className="small muted" style={{ flex: 'none' }}>{suffix}</span>
        </div>
      ) : (
        children
      )}
      {hint && <span className="field__hint">{hint}</span>}
    </label>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = '', ...rest } = props
  return <input className={`input ${className}`} {...rest} />
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = '', ...rest } = props
  return <select className={`select ${className}`} {...rest} />
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className = '', ...rest } = props
  return <textarea className={`textarea ${className}`} {...rest} />
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!checked)}
    />
  )
}

export function SettingRow({
  title,
  desc,
  children,
  pro,
}: {
  title: ReactNode
  desc?: ReactNode
  children: ReactNode
  pro?: boolean
}) {
  return (
    <div className="row row--between" style={{ padding: '11px 0', gap: 16 }}>
      <div style={{ minWidth: 0 }}>
        <div className="row" style={{ gap: 6 }}>
          <span style={{ fontSize: 14, fontWeight: 620 }}>{title}</span>
          {pro && <ProBadge />}
        </div>
        {desc && <div className="tiny muted" style={{ marginTop: 2 }}>{desc}</div>}
      </div>
      <div style={{ flex: 'none' }}>{children}</div>
    </div>
  )
}

/* ── Segmented control ─────────────────────────────────────────────────── */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  block,
}: {
  value: T
  options: Array<{ value: T; label: ReactNode }>
  onChange: (v: T) => void
  block?: boolean
}) {
  return (
    <div className={`segmented ${block ? 'segmented--block' : ''}`} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          className="segmented__item"
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ── Sheet / modal ─────────────────────────────────────────────────────── */
export function Sheet({
  open,
  title,
  onClose,
  children,
  footer,
  wide,
  flush,
}: {
  open: boolean
  title: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
  flush?: boolean
}) {
  const labelId = useId()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        className={`sheet ${wide ? 'sheet--wide' : ''}`}
      >
        <header className="sheet__head">
          <h2 className="sheet__title truncate" id={labelId}>{title}</h2>
          <Button variant="ghost" icon="close" aria-label="Close" onClick={onClose} />
        </header>
        <div className={`sheet__body ${flush ? 'sheet__body--flush' : ''}`}>{children}</div>
        {footer && <footer className="sheet__foot">{footer}</footer>}
      </div>
    </div>
  )
}

/* ── Toasts ────────────────────────────────────────────────────────────── */
interface Toast { id: number; message: string }
const ToastCtx = createContext<(message: string) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const push = useCallback((message: string) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t.slice(-2), { id, message }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2400)
  }, [])

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toast-host" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div className="toast" key={t.id}>{t.message}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)

/* ── Empty state ───────────────────────────────────────────────────────── */
export function Empty({
  icon = 'plate',
  title,
  hint,
  action,
}: {
  icon?: IconName
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <Icon name={icon} size={30} style={{ opacity: 0.5, marginBottom: 6 }} />
      <div style={{ fontWeight: 620, color: 'var(--text-muted)' }}>{title}</div>
      {hint && <div className="tiny" style={{ marginTop: 4 }}>{hint}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  )
}

/* ── Progress bar ──────────────────────────────────────────────────────── */
export function Bar({
  value,
  max,
  color = 'var(--brand)',
  overColor = 'var(--bad)',
  thin,
}: {
  value: number
  max: number
  color?: string
  overColor?: string
  thin?: boolean
}) {
  const pct = max > 0 ? (value / max) * 100 : 0
  const over = pct > 100
  return (
    <div className={`bar ${thin ? 'bar--thin' : ''}`}>
      <div
        className="bar__fill"
        style={{ width: `${Math.min(pct, 100)}%`, background: over ? overColor : color }}
      />
    </div>
  )
}

/* ── PRO gate ──────────────────────────────────────────────────────────── */
export function ProGate({ feature, onUpgrade }: { feature: string; onUpgrade: () => void }) {
  return (
    <div className="pro-lock">
      <Icon name="lock" size={26} style={{ color: 'var(--warn)' }} />
      <div style={{ fontWeight: 700 }}>{feature} is a Premium feature</div>
      <div className="small muted" style={{ maxWidth: 320 }}>
        Unlock advanced goals, full nutrient dashboards, fasting and data export.
      </div>
      <Button variant="primary" icon="sparkle" onClick={onUpgrade}>
        Unlock Premium
      </Button>
    </div>
  )
}

/* ── Number stepper ────────────────────────────────────────────────────── */
export function Stepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max = 9999,
  suffix,
}: {
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  max?: number
  suffix?: string
}) {
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100))
  return (
    <div className="row" style={{ gap: 8 }}>
      <Button size="sm" icon="chevron-left" aria-label="Decrease" onClick={() => onChange(clamp(value - step))} />
      <div className="num" style={{ minWidth: 74, textAlign: 'center', fontWeight: 700 }}>
        {value}
        {suffix ? ` ${suffix}` : ''}
      </div>
      <Button size="sm" icon="chevron-right" aria-label="Increase" onClick={() => onChange(clamp(value + step))} />
    </div>
  )
}

/* ── Theme ─────────────────────────────────────────────────────────────── */
export type Theme = 'light' | 'dark'

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('nutritrack-pro/theme') as Theme | null
    if (saved === 'light' || saved === 'dark') return saved
    return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content',
      theme === 'dark' ? '#0b0f14' : '#f6f7f9',
    )
    localStorage.setItem('nutritrack-pro/theme', theme)
  }, [theme])

  return useMemo(() => [theme, setTheme], [theme])
}
