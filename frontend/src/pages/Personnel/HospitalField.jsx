import { useEffect, useState } from 'react'
import Input from '../../components/ui/Input'
import modal from '../../components/ui/Modal.module.css'
import styles from './Personnel.module.css'
import { api } from '../../services/api'
import { matches } from './search'

// Choix de l'hôpital d'un médecin : recherche, sélection et ajout
export default function HospitalField({ value, onChange, onAddingChange, error }) {
  const [hospitals, setHospitals] = useState([])
  const [loadError, setLoadError] = useState('')
  const [query, setQuery] = useState('')
  // null : le mini-formulaire d'ajout est fermé
  const [draft, setDraft] = useState(null)
  const [addError, setAddError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api('/hopitaux')
      .then(setHospitals)
      .catch((e) => setLoadError(e.message))
  }, [])

  const results = hospitals.filter((h) => matches(query, h.nom, h.ville))
  const selected = hospitals.find((h) => String(h.id) === value)

  function openDraft() {
    setDraft({ nom: query.trim(), ville: '' })
    onAddingChange(true)
  }

  function closeDraft() {
    setDraft(null)
    setAddError('')
    onAddingChange(false)
  }

  function setDraftField(field) {
    return (e) => setDraft((d) => ({ ...d, [field]: e.target.value }))
  }

  async function addHospital() {
    const nom = draft.nom.trim()
    const ville = draft.ville.trim()
    if (!nom || !ville) {
      setAddError('Saisissez le nom et la ville.')
      return
    }
    setSaving(true)
    try {
      const { id } = await api('/hopitaux', { method: 'POST', body: { nom, ville } })
      setHospitals((list) =>
        [...list, { id, nom, ville }].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
      )
      onChange(String(id))
      setQuery('')
      closeDraft()
    } catch (e) {
      setAddError(e.message)
    } finally {
      setSaving(false)
    }
  }

  // Dans ces champs, Entrée ne doit pas valider le compte
  function onEnter(action) {
    return (e) => {
      if (e.key !== 'Enter') return
      e.preventDefault()
      action?.()
    }
  }

  if (draft) {
    return (
      <div className={modal.group}>
        <Input
          label="Nom du nouvel hôpital"
          value={draft.nom}
          onChange={setDraftField('nom')}
          onKeyDown={onEnter(() => !saving && addHospital())}
          maxLength={150}
          autoFocus
        />
        <Input
          label="Ville"
          value={draft.ville}
          onChange={setDraftField('ville')}
          onKeyDown={onEnter(() => !saving && addHospital())}
          maxLength={100}
          error={addError}
        />
        <div className={modal.actions}>
          <button type="button" className={modal.cancel} onClick={closeDraft}>
            Retour à la liste
          </button>
          <button type="button" className={modal.confirm} onClick={addHospital} disabled={saving}>
            Ajouter l’hôpital
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="field">
      <Input
        label="Hôpital"
        type="search"
        placeholder="Rechercher par nom ou ville"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onEnter()}
      />
      <div className={styles.options} role="radiogroup" aria-label="Hôpitaux">
        {results.map((h) => (
          <label key={h.id} className={styles.option}>
            <input
              type="radio"
              name="hospital"
              checked={String(h.id) === value}
              onChange={() => onChange(String(h.id))}
            />
            <span>{h.nom}</span>
            <small>{h.ville}</small>
          </label>
        ))}
        {!results.length && <p className={styles.none}>Aucun hôpital trouvé.</p>}
      </div>
      {selected && <span className={styles.selected}>Sélectionné : {selected.nom}</span>}
      {(error || loadError) && <span className="field__error">{error || loadError}</span>}
      <button type="button" className={modal.cancel} onClick={openDraft}>
        + Ajouter un hôpital
      </button>
    </div>
  )
}
