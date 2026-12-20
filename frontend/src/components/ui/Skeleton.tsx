import type { CSSProperties } from 'react'
import styles from './Skeleton.module.scss'

type SkeletonProps = {
  width?: CSSProperties['width']
  height?: CSSProperties['height']
  shape?: 'rect' | 'block' | 'text' | 'circle'
  className?: string
}

// A grey shimmering block that stands in for content the API hasn't sent yet.
function Skeleton({ width, height, shape = 'rect', className }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={[styles.skeleton, styles[shape], className].filter(Boolean).join(' ')}
      style={{ width, height }}
    />
  )
}

export default Skeleton
