import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { api } from '../../services/api'
import { buildPlaces, normPlace } from './places'
import styles from './DonationModal.module.css'

// Lieu de prélèvement : saisie libre, avec les lieux connus en suggestion
export default function PlaceField({ value, onChange, onPlacesLoaded }) {
  const [places, setPlaces] = useState(() => buildPlaces([], []))
  const [open, setOpen] = useState(false)
  // La liste n'est filtrée qu'après une saisie, pas à la simple ouverture
  const [typed, setTyped] = useState(false)

  useEffect(() => {
    // Si une des deux requêtes échoue, on garde les suggestions disponibles
    Promise.all([api('/dons').catch(() => []), api('/hopitaux').catch(() => [])])
      .then(([dons, hopitaux]) => {
        const list = buildPlaces(dons, hopitaux)
        setPlaces(list)
        onPlacesLoaded(list)
      })
  }, [onPlacesLoaded])

  const query = typed ? normPlace(value) : ''
  const results = places.filter((p) => normPlace(p).includes(query))
  const isNew = value.trim() && !places.some((p) => normPlace(p) === normPlace(value))

  function show() {
    setOpen(true)
    setTyped(false)
  }

  function choose(place) {
    onChange(place)
    setOpen(false)
  }

  function onKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault()
      setOpen(false)
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation() // ferme la liste, pas la fenêtre
      setOpen(false)
    }
  }

  return (
    <div
      className={styles.field}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <label className={styles.label} htmlFor="don-place">
        Lieu de prélèvement
      </label>
      <div className={styles.selectWrap}>
        <input
          id="don-place"
          className={`${styles.input} ${styles.placeInput}`}
          placeholder="Choisissez ou saisissez un lieu"
          autoComplete="off"
          maxLength={150}
          value={value}
          onFocus={(e) => {
            e.target.select()
            show()
          }}
          onClick={() => !open && show()}
          onChange={(e) => {
            onChange(e.target.value)
            setTyped(true)
            setOpen(true)
          }}
          onKeyDown={onKeyDown}
        />
        <ChevronDown size={14} className={styles.chevron} />
      </div>
      {open && results.length > 0 && (
        <ul className={styles.places}>
          {results.map((p) => (
            <li key={p}>
              <button
                type="button"
                // garde le focus dans le champ pendant le clic
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(p)}
              >
                {p}
              </button>
            </li>
          ))}
        </ul>
      )}
      {isNew && (
        <span className={styles.hint}>
          Nouveau lieu : il sera proposé après l’enregistrement du don.
        </span>
      )}
    </div>
  )
}
