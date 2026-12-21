import type { ComponentProps } from 'react'
import { Link } from 'react-router'
import styles from './Button.module.scss'

type Variant = { variant?: 'primary' | 'outline' }

function classes(variant: Variant['variant'] = 'primary', className?: string) {
  return [styles.button, styles[variant], className].filter(Boolean).join(' ')
}

function Button({ variant, className, ...props }: ComponentProps<'button'> & Variant) {
  return <button type="button" className={classes(variant, className)} {...props} />
}

export function ButtonLink({ variant, className, ...props }: ComponentProps<typeof Link> & Variant) {
  return <Link className={classes(variant, className)} {...props} />
}

export default Button
