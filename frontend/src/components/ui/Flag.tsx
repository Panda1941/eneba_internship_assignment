import type { ReactNode } from 'react'
import styles from './Flag.module.scss'

// Drawn here because Windows shows flag emoji as letters.
type Stripes = { direction: 'rows' | 'columns'; colors: string[] }

const stripes: Record<string, Stripes> = {
  LT: { direction: 'rows', colors: ['#fdb913', '#006a44', '#c1272d'] },
  LV: { direction: 'rows', colors: ['#9e3039', '#9e3039', '#fff', '#9e3039', '#9e3039'] },
  EE: { direction: 'rows', colors: ['#0072ce', '#000', '#fff'] },
  PL: { direction: 'rows', colors: ['#fff', '#dc143c'] },
  DE: { direction: 'rows', colors: ['#000', '#d00', '#ffce00'] },
  NL: { direction: 'rows', colors: ['#ae1c28', '#fff', '#21468b'] },
  FR: { direction: 'columns', colors: ['#002395', '#fff', '#ed2939'] },
  IT: { direction: 'columns', colors: ['#009246', '#fff', '#ce2b37'] },
}

const drawn: Record<string, ReactNode> = {
  GB: (
    <>
      <path fill="#012169" d="M0 0h30v30H0z" />
      <path stroke="#fff" strokeWidth="6" d="m0 0 30 30M30 0 0 30" />
      <path stroke="#c8102e" strokeWidth="2.5" d="m0 0 30 30M30 0 0 30" />
      <path stroke="#fff" strokeWidth="10" d="M15 0v30M0 15h30" />
      <path stroke="#c8102e" strokeWidth="6" d="M15 0v30M0 15h30" />
    </>
  ),
  US: (
    <>
      <path fill="#fff" d="M0 0h30v30H0z" />
      <path stroke="#b22234" strokeWidth="3.3" d="M0 1.7h30M0 8.3h30M0 15h30M0 21.7h30M0 28.3h30" />
      <path fill="#3c3b6e" d="M0 0h16v16.6H0z" />
    </>
  ),
}

function Flag({ country }: { country: string }) {
  const flag = stripes[country]
  if (!flag && !drawn[country]) return <span>{country}</span>
  return (
    <svg className={styles.flag} viewBox="0 0 30 30" aria-hidden="true">
      {drawn[country]}
      {flag?.colors.map((color, index) => {
        const size = 30 / flag.colors.length
        return flag.direction === 'rows' ? (
          <rect key={index} y={index * size} width="30" height={size} fill={color} />
        ) : (
          <rect key={index} x={index * size} width={size} height="30" fill={color} />
        )
      })}
    </svg>
  )
}

export default Flag
