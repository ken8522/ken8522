import type { SVGProps } from 'react'

export type IconName =
  | 'home' | 'diary' | 'plus' | 'progress' | 'more' | 'search' | 'barcode'
  | 'chevron-left' | 'chevron-right' | 'chevron-down' | 'close' | 'check'
  | 'trash' | 'edit' | 'flame' | 'dumbbell' | 'water' | 'scale' | 'clock'
  | 'star' | 'bolt' | 'target' | 'chart' | 'settings' | 'download' | 'upload'
  | 'copy' | 'book' | 'plate' | 'moon' | 'sun' | 'info' | 'lock' | 'sparkle'
  | 'trending-down' | 'trending-up' | 'calendar' | 'ruler' | 'timer' | 'share'

/** Single-path-per-name 24×24 stroke icon set — keeps the bundle tiny. */
const PATHS: Record<IconName, string> = {
  home: 'M3 10.5 12 3l9 7.5M5.5 9.5V20a1 1 0 0 0 1 1H9.5v-5.5h5V21h3a1 1 0 0 0 1-1V9.5',
  diary: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H18a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6.5A1.5 1.5 0 0 1 5 19.5zM5 17.5h13M9 7.5h6M9 11h6',
  plus: 'M12 5v14M5 12h14',
  progress: 'M4 19V9m5 10V5m5 14v-7m5 7V7',
  more: 'M4 7h16M4 12h16M4 17h16',
  search: 'M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm6.2-1.8L21 21',
  barcode: 'M3 5v14M6.5 5v14M10 5v10M13.5 5v14M17 5v10M20.5 5v14',
  'chevron-left': 'm14.5 5-7 7 7 7',
  'chevron-right': 'm9.5 5 7 7-7 7',
  'chevron-down': 'm5 9.5 7 7 7-7',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'm4.5 12.5 5 5 10-11',
  trash: 'M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5',
  edit: 'M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3zM15.5 6.5l3 3',
  flame: 'M12 22a6 6 0 0 0 6-6c0-4.5-4-6.5-4-10 0 0-3 1.5-3 5 0 1.5-1 2-1.5 2S9 11.5 9 10c-1.5 1.5-3 3.5-3 6a6 6 0 0 0 6 6z',
  dumbbell: 'M3 12h2m14 0h2M6.5 8v8m11-8v8M9.5 6.5v11m5-11v11M9.5 12h5',
  water: 'M12 21a6 6 0 0 0 6-6c0-4-6-12-6-12S6 11 6 15a6 6 0 0 0 6 6z',
  scale: 'M4 8h16l-1.5 12.5h-13zM8.5 8V6a3.5 3.5 0 0 1 7 0v2M12 11.5v5m-2.5-2.5h5',
  clock: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zm0-14v5.5l3.5 2',
  star: 'm12 3.5 2.6 5.6 6 .8-4.4 4.2 1.1 6L12 17.2 6.7 20.1l1.1-6L3.4 9.9l6-.8z',
  bolt: 'M13.5 3 5 13.5h5.5L10 21l9-11h-5.5z',
  target: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zm0-4.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zM12 12h.01',
  chart: 'M4 4v16h16M8 15l3.5-4 3 2.5L20 7',
  settings: 'M12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7zM19.4 13a7.6 7.6 0 0 0 0-2l2-1.4-2-3.4-2.3 1a7.6 7.6 0 0 0-1.7-1L14.9 3H9.1l-.5 2.2a7.6 7.6 0 0 0-1.7 1l-2.3-1-2 3.4L4.6 11a7.6 7.6 0 0 0 0 2l-2 1.4 2 3.4 2.3-1a7.6 7.6 0 0 0 1.7 1l.5 2.2h5.8l.5-2.2a7.6 7.6 0 0 0 1.7-1l2.3 1 2-3.4z',
  download: 'M12 3.5v12m0 0-4.5-4.5M12 15.5 16.5 11M4.5 19.5h15',
  upload: 'M12 20.5v-12m0 0L7.5 13M12 8.5 16.5 13M4.5 4.5h15',
  copy: 'M8.5 8.5h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1zM4.5 15.5V4.5a1 1 0 0 1 1-1h11',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zm2 14h13',
  plate: 'M12 20a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm0-4a4 4 0 1 1 0-8 4 4 0 0 1 0 8z',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
  sun: 'M12 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10zM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8',
  info: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zm0-9.5V16m0-8.5h.01',
  lock: 'M6.5 10.5h11a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zm1.5 0V7a4 4 0 0 1 8 0v3.5',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
  'trending-down': 'M4 7l6 6 3.5-3.5L20 16m0 0v-4.5m0 4.5h-4.5',
  'trending-up': 'M4 17l6-6 3.5 3.5L20 8m0 0v4.5M20 8h-4.5',
  calendar: 'M4.5 6.5a1 1 0 0 1 1-1h13a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1zM4.5 10h15M8.5 3.5V7M15.5 3.5V7',
  ruler: 'M3.5 14.5 14.5 3.5l6 6-11 11zM7 11l2 2m1.5-5.5 2 2M14 4.5l2 2',
  timer: 'M12 22a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm0-12.5V14l2.5 1.5M9.5 2h5M18.5 5.5 20 7',
  share: 'M12 3.5v12m0-12L8 7.5M12 3.5 16 7.5M5 13.5v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6',
}

interface Props extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName
  size?: number
  filled?: boolean
}

export function Icon({ name, size = 20, filled = false, ...rest }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  )
}

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="12.5" fill="none" stroke="var(--surface-2)" strokeWidth="5" />
      <circle
        cx="16"
        cy="16"
        r="12.5"
        fill="none"
        stroke="var(--brand)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={2 * Math.PI * 12.5}
        strokeDashoffset={2 * Math.PI * 12.5 * 0.28}
        transform="rotate(-90 16 16)"
      />
    </svg>
  )
}
