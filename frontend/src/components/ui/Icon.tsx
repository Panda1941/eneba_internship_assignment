export type IconName =
  | 'search'
  | 'heart'
  | 'cart'
  | 'user'
  | 'menu'
  | 'chevron-left'
  | 'chevron-right'
  | 'gamepad'
  | 'layers'
  | 'gift'
  | 'refresh'
  | 'monitor'
  | 'tv'
  | 'star'
  | 'check'
  | 'trash'
  | 'plus'
  | 'minus'
  | 'globe'
  | 'key'
  | 'bolt'
  | 'info'
  | 'close'

const paths: Record<IconName, string> = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z',
  cart: 'M3 4h2l2.4 11h10.2L20 8H6.2M9 20h.01M17 20h.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
  menu: 'M4 6h16M4 12h16M4 18h16',
  'chevron-left': 'm15 5-7 7 7 7',
  'chevron-right': 'm9 5 7 7-7 7',
  gamepad: 'M7 8h10a5 5 0 0 1 0 10c-1.5 0-2.5-1-3-2h-4c-.5 1-1.5 2-3 2A5 5 0 0 1 7 8Zm0 3v4m-2-2h4m6-1h.01M17 14h.01',
  layers: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5',
  gift: 'M4 9h16v4H4zm1 4v8h14v-8M12 9v12m0-12c-1-3-5-4-5-1.5S10 9 12 9Zm0 0c1-3 5-4 5-1.5S14 9 12 9Z',
  refresh: 'M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9M19 3v4h-4M5 21v-4h4',
  monitor: 'M3 4h18v12H3zm5 16h8m-4-4v4',
  tv: 'M3 7h18v13H3zm5-4 4 4 4-4',
  star: 'm12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8L12 3.5Z',
  check: 'm5 12.5 4.5 4.5L19 7',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3 12h18M12 3c5 5.5 5 12.5 0 18M12 3c-5 5.5-5 12.5 0 18',
  key: 'M15.5 4a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM12.3 11.7 4 20m3-3 2.5 2.5',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6l1-7Z',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 8v5m0-8.5h.01',
  close: 'm6 6 12 12M18 6 6 18',
}

type IconProps = {
  name: IconName
  size?: number
  // Fill the shape instead of outlining it only.
  filled?: boolean
}

function Icon({ name, size = 24, filled = false }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}

export default Icon
