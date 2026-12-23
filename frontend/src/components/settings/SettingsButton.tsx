import { useId, useRef, useState } from 'react'
import { loadSettings, saveSettings, useSettings } from '../../settings/settingsStore'
import { formatDate } from '../../utils/date'
import Button from '../ui/Button'
import Flag from '../ui/Flag'
import Icon from '../ui/Icon'
import styles from './SettingsButton.module.scss'

// The header's country and currency, which opens the settings dialog.
function SettingsButton({ className }: { className?: string }) {
  const { country, currency } = useSettings()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  // The header and the footer each have one.
  const titleId = useId()

  return (
    <>
      <button
        type="button"
        className={[styles.trigger, className].filter(Boolean).join(' ')}
        aria-haspopup="dialog"
        aria-label={`Settings: ${country?.name ?? 'country not set'}, English, ${currency.name}`}
        onClick={() => {
          // Tries again if the options failed to load with the page.
          loadSettings().catch(() => {})
          setOpen(true)
          dialogRef.current?.showModal()
        }}
      >
        {country && <Flag country={country.code} />}
        <span className={styles.label}>
          English
          <span className={styles.divider} aria-hidden="true" />
          {currency.code}
        </span>
      </button>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        {/* Mounted per opening, so a cancelled change is forgotten. */}
        {open && <SettingsForm titleId={titleId} onDone={() => dialogRef.current?.close()} />}
      </dialog>
    </>
  )
}

function SettingsForm({ titleId, onDone }: { titleId: string; onDone: () => void }) {
  const { options, failed, country, currency } = useSettings()
  // undefined until changed, so options that load late still show the saved choice.
  const [newCountry, setNewCountry] = useState<string>()
  const [newCurrency, setNewCurrency] = useState<string>()
  const countryCode = newCountry ?? country?.code ?? ''
  const currencyCode = newCurrency ?? currency.code
  const unavailable = options.countries.length === 0

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault()
        saveSettings(countryCode, currencyCode)
        onDone()
      }}
    >
      <button type="button" className={styles.close} aria-label="Close" onClick={onDone}>
        <Icon name="close" size={20} />
      </button>
      <h2 className={styles.title} id={titleId}>
        Update your settings
      </h2>
      <p className={styles.intro}>We mark keys that don't work in your country and show prices in your currency.</p>
      {unavailable && failed && (
        <p className={styles.error} role="alert">
          Couldn't load the options. Close this and try again in a moment.
        </p>
      )}

      <label className={styles.field}>
        Country
        <select value={countryCode} disabled={unavailable} onChange={(event) => setNewCountry(event.target.value)}>
          {options.countries.map((option) => (
            <option key={option.code} value={option.code}>
              {option.name}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        Language
        <select defaultValue="en">
          <option value="en">English</option>
        </select>
      </label>
      <label className={styles.field}>
        Currency
        <select value={currencyCode} disabled={unavailable} onChange={(event) => setNewCurrency(event.target.value)}>
          {options.currencies.map((option) => (
            <option key={option.code} value={option.code}>
              {option.name} ({option.code})
            </option>
          ))}
        </select>
      </label>
      {currencyCode !== 'EUR' && (
        <p className={styles.note}>
          Converted at the European Central Bank's rate of {formatDate(options.ratesDate)}. You still pay in euros.
        </p>
      )}

      <div className={styles.actions}>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={unavailable}>
          Save
        </Button>
      </div>
    </form>
  )
}

export default SettingsButton
