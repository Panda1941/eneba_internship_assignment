import styles from './StockNote.module.scss'

const LOW_STOCK = 5

type StockNoteProps = {
  stock: number
  // Shows nothing while there is plenty.
  onlyLow?: boolean
}

function StockNote({ stock, onlyLow = false }: StockNoteProps) {
  const low = stock <= LOW_STOCK
  if (onlyLow && !low) return null
  return <p className={low ? styles.low : styles.ok}>{low ? `Only ${stock} left` : 'In stock'}</p>
}

export default StockNote
