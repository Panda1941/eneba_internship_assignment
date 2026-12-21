import { useRef, useState, type KeyboardEvent } from 'react'
import type { Screenshot } from '../../api/products'
import Icon from '../../components/ui/Icon'
import styles from './Gallery.module.scss'

type GalleryProps = {
  name: string
  screenshots: Screenshot[]
}

// A row of screenshot thumbnails. Clicking one opens it full size in a dialog
// with previous and next; the native dialog handles Escape and focus.
function Gallery({ name, screenshots }: GalleryProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  // null while the dialog is closed, so full-size images load only on demand.
  const [open, setOpen] = useState<number | null>(null)
  const count = screenshots.length

  function show(index: number) {
    setOpen(index)
    dialogRef.current?.showModal()
  }

  function step(by: 1 | -1) {
    setOpen((current) => (current === null ? null : (current + by + count) % count))
  }

  function onKeyDown(event: KeyboardEvent) {
    if (count < 2) return
    if (event.key === 'ArrowLeft') step(-1)
    if (event.key === 'ArrowRight') step(1)
  }

  return (
    <section aria-label="Screenshots">
      <ul className={styles.thumbs}>
        {screenshots.map((screenshot, index) => (
          <li key={screenshot.imageUrl}>
            <button
              type="button"
              className={styles.thumb}
              aria-label={`Enlarge screenshot ${index + 1} of ${count}`}
              onClick={() => show(index)}
            >
              <img src={screenshot.thumbUrl} alt="" loading="lazy" />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        className={styles.viewer}
        aria-label={`${name} screenshots`}
        onClose={() => setOpen(null)}
        onKeyDown={onKeyDown}
        onClick={(event) => {
          // The dialog fills the window; anything but the picture and controls closes it.
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        {open !== null && (
          <>
            <img src={screenshots[open].imageUrl} alt={`${name}, screenshot ${open + 1}`} />
            <button
              type="button"
              className={`${styles.control} ${styles.close}`}
              aria-label="Close"
              onClick={() => dialogRef.current?.close()}
            >
              <Icon name="close" size={28} />
            </button>
            {count > 1 && (
              <>
                <button
                  type="button"
                  className={`${styles.control} ${styles.prev}`}
                  aria-label="Previous screenshot"
                  onClick={() => step(-1)}
                >
                  <Icon name="chevron-left" size={40} />
                </button>
                <button
                  type="button"
                  className={`${styles.control} ${styles.next}`}
                  aria-label="Next screenshot"
                  onClick={() => step(1)}
                >
                  <Icon name="chevron-right" size={40} />
                </button>
                <p className={styles.position} aria-live="polite">
                  {open + 1} / {count}
                </p>
              </>
            )}
          </>
        )}
      </dialog>
    </section>
  )
}

export default Gallery
