import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import Icon from '../ui/Icon'
import styles from './HeaderPopover.module.scss'

// The popover's default width, how far its right edge sits past the middle of the button, and
// the least space it keeps to the window's edge.
const DEFAULT_WIDTH = 360
const EDGE_OFFSET = 32
const MIN_MARGIN = 20

type Position = CSSProperties & Record<'--top' | '--right' | '--width' | '--arrow-right', string>

function positionUnder(button: HTMLElement, maxWidth: number): Position {
  const box = button.getBoundingClientRect()
  const pageWidth = document.documentElement.clientWidth
  const centerFromRight = pageWidth - (box.left + box.width / 2)
  const width = Math.min(maxWidth, pageWidth - 2 * MIN_MARGIN)
  // Lined up with the icon, but never past either side of the window.
  const right = Math.max(MIN_MARGIN, Math.min(centerFromRight - EDGE_OFFSET, pageWidth - MIN_MARGIN - width))
  return {
    '--top': `${box.bottom}px`,
    '--right': `${right}px`,
    '--width': `${width}px`,
    '--arrow-right': `${centerFromRight - right}px`,
  }
}

type HeaderPopoverProps = {
  // Accessible name of the button.
  label: string
  title: string
  // Leaves out the title and close button. The title still names the dialog for
  // screen readers; Escape and the backdrop still close it.
  hideHeader?: boolean
  width?: number
  // What the button shows.
  trigger: ReactNode
  // Mounted only while open, so its data loads when it is needed.
  children: ReactNode
}

// A header button that opens a panel below it, as on eneba.com. A modal dialog
// handles Escape, focus and the backdrop.
function HeaderPopover({ label, title, hideHeader, width = DEFAULT_WIDTH, trigger, children }: HeaderPopoverProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  // null while closed.
  const [position, setPosition] = useState<Position | null>(null)
  const open = position !== null

  const place = useCallback(() => {
    if (buttonRef.current) setPosition(positionUnder(buttonRef.current, width))
  }, [width])

  useEffect(() => {
    if (!open) return
    // The page can still scroll or resize behind the dialog and move the button.
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place)
    }
  }, [open, place])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={styles.trigger}
        aria-haspopup="dialog"
        aria-label={label}
        onClick={() => {
          place()
          dialogRef.current?.showModal()
        }}
      >
        {trigger}
      </button>

      <dialog
        ref={dialogRef}
        className={styles.popover}
        style={position ?? undefined}
        aria-label={title}
        onClose={() => setPosition(null)}
        onClick={(event) => {
          // Close on the backdrop, and when a link leads to another page.
          const target = event.target as Element
          if (target === event.currentTarget || target.closest('a')) event.currentTarget.close()
        }}
      >
        {open && (
          <div className={styles.panel}>
            {!hideHeader && (
              <div className={styles.header}>
                <h2 className={styles.title}>{title}</h2>
                <button
                  type="button"
                  className={styles.close}
                  aria-label="Close"
                  onClick={() => dialogRef.current?.close()}
                >
                  <Icon name="close" size={20} />
                </button>
              </div>
            )}
            {children}
          </div>
        )}
      </dialog>
    </>
  )
}

export default HeaderPopover
