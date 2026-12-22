import { useActivates, useSettings } from '../../settings/settingsStore'
import styles from './RegionLabel.module.scss'

type RegionLabelProps = {
  region: string
  label: string
}

// A product's region, marked when its key won't work in the visitor's country.
function RegionLabel({ region, label }: RegionLabelProps) {
  const activates = useActivates(region)
  const { country } = useSettings()

  return (
    <span className={[styles.region, activates === false && styles.blocked].filter(Boolean).join(' ')}>
      {label}
      {activates === false && ` · not for ${country?.name}`}
    </span>
  )
}

export default RegionLabel
