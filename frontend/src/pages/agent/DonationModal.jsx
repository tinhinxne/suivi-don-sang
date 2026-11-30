import { useEffect, useState } from 'react'
import { Droplet, ChevronDown } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import ModalFooter from '../../components/ui/ModalFooter'
import DonorPicker from './DonorPicker'
import NewDonorModal from './NewDonorModal'
import { api } from '../../services/api'
import { places } from './mockData'
import { formatDate } from './formatDate'
import {
  addDays,
  isoLocal,
  MAX_JOURS_PASSE,
  prochainDonPossible,
  validerDateDon,
} from './dateRules'
import styles from './DonationModal.module.css'

export default function DonationModal({ onClose, onSave }) {
  const [donors, setDonors] = useState([])
  const [donorId, setDonorId] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [date, setDate] = useState(isoLocal()) // par défaut : aujourd'hui
  const [place, setPlace] = useState(places[0])
  const [newDonor, setNewDonor] = useState(null) // null = fermé, sinon { nom }
  const [saving, setSaving] = useState(false)      // ← AJOUTÉE
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    api('/donneurs')
      .then((rows) => {
        setDonors(rows)
        if (rows.length === 1) setDonorId(String(rows[0].id))
      })
      .catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false))
  }, [])

  const donor = donors.find((d) => String(d.id) === String(donorId))
  const dateError = validerDateDon(date)
  const prochain = donor?.dernier_don ? prochainDonPossible(donor.dernier_don) : ''
  const tropTot = Boolean(prochain) && date < prochain

  const handleDonorCreated = (d) => {
    setDonors((list) => [...list, d])
    setDonorId(String(d.id))
    setNewDonor(null)
  }

    const handleSave = async () => {
    setSaving(true)
    setSaveError('')
    try {
      await onSave({ donneurId: donor.id, date, place })
    } catch (e) {
      setSaveError(e.message)
      setSaving(false)
    }
  }

  return (
    <>
      <Modal
        // Échap ne ferme pas ce modal tant que « Nouveau donneur » est ouvert
        onClose={newDonor ? () => {} : onClose}
        icon={Droplet}
        title="Enregistrer un don"
      >
        <div className={styles.form}>
          <div className={styles.field}>
            <span className={styles.label}>Donneur</span>
            <DonorPicker
              donors={donors}
              selectedId={donorId}
              loading={loading}
              onSelect={(id) => setDonorId(String(id))}
              onCreateNew={(nom) => setNewDonor({ nom })}
            />
            {loadError && <span className={styles.error}>{loadError}</span>}
            {donor && (
              <div className={styles.donorInfo}>
                <span>
                  {donor.nom} {donor.prenom} · <strong>{donor.groupe_sanguin}</strong>
                </span>
                <span>
                  {donor.dernier_don
                    ? `Dernier don : ${formatDate(String(donor.dernier_don).slice(0, 10))}`
                    : 'Aucun don pour ce donneur'}
                </span>
              </div>
            )}
            {tropTot && (
              <span className={styles.error} role="alert">
                Prochain don possible à partir du {formatDate(prochain)} (8 semaines minimum).
              </span>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="don-date">
              Date du don
            </label>
            <input
              id="don-date"
              type="date"
              className={`${styles.input} ${dateError ? styles.inputInvalid : ''}`}
              min={addDays(-MAX_JOURS_PASSE)}
              max={isoLocal()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={dateError ? 'true' : undefined}
            />
            {dateError ? (
              <span className={styles.error}>{dateError}</span>
            ) : (
              <span className={styles.hint}>
                Entre le {formatDate(addDays(-MAX_JOURS_PASSE))} et aujourd'hui.
              </span>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="don-place">
              Lieu de prélèvement
            </label>
            <div className={styles.selectWrap}>
              <select
                id="don-place"
                className={styles.input}
                value={place}
                onChange={(e) => setPlace(e.target.value)}
              >
                {places.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              <ChevronDown size={14} className={styles.chevron} />
            </div>
          </div>
        </div>

                {saveError && <span className={styles.error}>{saveError}</span>}

        <ModalFooter
          onCancel={onClose}
          onConfirm={handleSave}
          confirmDisabled={!!dateError || !donor || tropTot || saving}
        />
      </Modal>

      {newDonor && (
        <NewDonorModal
          initialNom={newDonor.nom}
          donors={donors}
          onClose={() => setNewDonor(null)}
          onCreated={handleDonorCreated}
          onSelectExisting={(d) => {
            setDonorId(String(d.id))
            setNewDonor(null)
          }}
        />
      )}
    </>
  )
}