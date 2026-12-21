import styles from './StockNote.module.scss'

const LOW_STOCK = 5

function StockNote({ stock }: { stock: number }) {
  const low = stock <= LOW_STOCK
  return <p className={low ? styles.low : styles.ok}>{low ? `Only ${stock} left` : 'In stock'}</p>
}

export default StockNote
