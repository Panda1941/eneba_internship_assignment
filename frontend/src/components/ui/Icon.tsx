// The site's own icon set: white line icons in eneba.com's style, drawn on a
// 24px grid with round caps and joins.
type Glyph = {
  // Outline, drawn with an even stroke.
  line?: string
  // Small solid details, such as wheels and buttons.
  solid?: string
}

const CIRCLE = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z'
const CART = 'M2.3 3.2h1.7a1.5 1.5 0 0 1 1.5 1.2L7.3 14.4a1.8 1.8 0 0 0 1.8 1.5h8.8a1.8 1.8 0 0 0 1.7-1.3l1.7-6.6a1.2 1.2 0 0 0-1.2-1.5H5.9'
const WHEELS = 'M9.7 18.3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM17.3 18.3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z'
const HEART =
  'M12 20.5C7.5 17.3 3 13.6 3 9.2c0-2.9 2.2-5 4.8-5 1.7 0 3.3.9 4.2 2.5.9-1.6 2.5-2.5 4.2-2.5 2.6 0 4.8 2.1 4.8 5 0 4.4-4.5 8.1-9 11.3Z'
const PUZZLE =
  'M5 8h3.7a2.7 2.7 0 1 1 4.8 0h2.7a1.5 1.5 0 0 1 1.5 1.5v2.7a2.7 2.7 0 1 1 0 4.8v2.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 5 8Z'
const BIG_CIRCLE = 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22Z'
const BIN = 'M5.5 6.8l.8 11.9a2 2 0 0 0 2 1.9h7.4a2 2 0 0 0 2-1.9l.8-11.9'
const STAR =
  'm12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6-4.4-4.3 6.1-.9L12 3.2Z'

const glyphs = {
  search: { line: 'M10.5 3.8a6.7 6.7 0 1 0 0 13.4 6.7 6.7 0 0 0 0-13.4ZM15.3 15.3l5.2 5.2' },
  heart: { line: HEART },
  'heart-filled': { line: HEART, solid: HEART },
  cart: { line: CART, solid: WHEELS },
  'cart-plus': { line: `${CART}M13.3 8.9v4.6M11 11.2h4.6`, solid: WHEELS },
  'cart-check': { line: `${CART}M10.9 11.3l1.8 1.8 3.2-3.5`, solid: WHEELS },
  user: {
    line: 'M12 3.5a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4ZM4.2 20.5c.4-3.5 3.5-5.7 7.8-5.7s7.4 2.2 7.8 5.7',
  },
  menu: { line: 'M4 6.5h16M4 12h16M4 17.5h10' },
  'chevron-left': { line: 'M14.8 5 8 12l6.8 7' },
  'chevron-down': { line: 'M5 9.2 12 16l7-6.8' },
  home: { line: 'M3.5 11 12 3.8l8.5 7.2M5.8 9.3v10.9h12.4V9.3M10 20.2v-5.6h4v5.6' },
  sort: { line: 'M6.5 4.5v15M3.5 16.5l3 3 3-3M12.5 6h8M12.5 11.5h6M12.5 17h4' },
  'chevron-right': { line: 'M9.2 5 16 12l-6.8 7' },
  gamepad: {
    line: 'M7 7.2h10a4.3 4.3 0 0 1 4.3 4.3v7.2a2.3 2.3 0 0 1-4.4 1l-1.8-3.6H8.9l-1.8 3.6a2.3 2.3 0 0 1-4.4-1v-7.2A4.3 4.3 0 0 1 7 7.2ZM12 7.2c0-2.6-1.5-4.4-4-4.4M7.6 10.1v3.2M6 11.7h3.2',
    solid: 'M17.3 9.6a1 1 0 1 0 0 2 1 1 0 0 0 0-2ZM15.1 11.8a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z',
  },
  puzzle: { line: PUZZLE },
  'gift-card': {
    line: 'M9.5 7V5.2a1.7 1.7 0 0 1 1.7-1.7h9.1A1.7 1.7 0 0 1 22 5.2v6.6a1.7 1.7 0 0 1-1.7 1.7H16M12.5 7H22M3.5 11.5h8A1.5 1.5 0 0 1 13 13v7a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 2 20v-7a1.5 1.5 0 0 1 1.5-1.5ZM7.5 11.5v10M2 16.2h11M7.5 11.5 5.2 8.9M7.5 11.5l2.3-2.6',
  },
  subscription: {
    line: 'M20.5 12a8.5 8.5 0 0 1-15.3 5.2M3.5 12a8.5 8.5 0 0 1 15.3-5.2M19.2 2.8v4.2H15M4.8 21.2V17H9',
    solid: 'M10.2 8.8v6.4a.4.4 0 0 0 .6.3l5-3.2a.4.4 0 0 0 0-.7l-5-3.2a.4.4 0 0 0-.6.4Z',
  },
  star: { line: STAR, solid: STAR },
  info: { line: `${CIRCLE}M12 11.3v5`, solid: 'M12 6.7a1.15 1.15 0 1 0 0 2.3 1.15 1.15 0 0 0 0-2.3Z' },
  trash: {
    line: `M3.8 6.8h16.4M8.8 6.8V5a1.6 1.6 0 0 1 1.6-1.6h3.2A1.6 1.6 0 0 1 15.2 5v1.8${BIN}M10 11v5.3M14 11v5.3`,
  },
  // The product facts fill the whole grid, to match the platform logo beside them.
  'circle-check': { line: `${BIG_CIRCLE}M6.6 12.9l3.3 4 7.2-9.3` },
  'circle-alert': { line: `${BIG_CIRCLE}M12 6.2v7.2`, solid: 'M12 16a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z' },
  key: {
    line: 'M10.4 18H8v2.6H5.4v2.3H1.1v-4.3l8.2-8.2c-1-1.5-1.1-2.9 0-4.1l4.2-4.2c.9-.9 2.2-1 3.2-.3 2.3 1.4 4.2 3.3 5.6 5.6.6 1 .5 2.2-.4 3.1l-4.2 4.3c-1.2 1.2-3 1.1-4.3-.2',
    solid: 'M17 5.3a1.55 1.55 0 1 0 0 3.1 1.55 1.55 0 0 0 0-3.1Z',
  },
  'instant-delivery': {
    line: 'M16.2 1.1a6.6 6.6 0 1 0 0 13.2 6.6 6.6 0 0 0 0-13.2ZM1.1 13.8V23M1.1 15.5h6.4c1.6 0 2.9 1.2 3.1 2.8M6.6 18.4h8.2c1.7 0 3 1.3 3.2 3.2H1.1',
    solid: 'M17.1 3.9l-3.9 4.5h2.5l-.6 3.4L19 7.3h-2.5Z',
  },
  'log-out': { line: 'M13.5 7.5V4.8a1.5 1.5 0 0 0-1.5-1.5H5a1.5 1.5 0 0 0-1.5 1.5v14.4A1.5 1.5 0 0 0 5 20.7h7a1.5 1.5 0 0 0 1.5-1.5v-2.7M9 12h12M17.7 8.5 21.2 12l-3.5 3.5' },
  plus: { line: 'M12 5v14M5 12h14' },
  minus: { line: 'M5 12h14' },
  check: { line: 'm5 12.6 4.6 4.6L19 7.4' },
  copy: {
    line: 'M10 8.5h8.5A1.5 1.5 0 0 1 20 10v8.5a1.5 1.5 0 0 1-1.5 1.5H10a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 10 8.5ZM5.5 15.5A1.5 1.5 0 0 1 4 14V5.5A1.5 1.5 0 0 1 5.5 4H14a1.5 1.5 0 0 1 1.5 1.5',
  },
  close: { line: 'm5.8 5.8 12.4 12.4M18.2 5.8 5.8 18.2' },
} satisfies Record<string, Glyph>

export type IconName = keyof typeof glyphs

type IconProps = {
  name: IconName
  size?: number
}

function Icon({ name, size = 24 }: IconProps) {
  const { line, solid }: Glyph = glyphs[name]
  // Drawn at one weight, a small icon would look faint and a large one heavy,
  // so the stroke grows slower than the icon: 1.6px at 16, 2.3px at 40.
  const strokeWidth = ((1.1 + size * 0.03) * 24) / size

  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none">
      {line && (
        <path d={line} stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      )}
      {solid && <path d={solid} fill="currentColor" />}
    </svg>
  )
}

export default Icon
