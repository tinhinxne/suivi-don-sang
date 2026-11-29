import { useEffect, useState } from 'react'
import { Droplet, ChevronDown, UserPlus } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import ModalFooter from '../../components/ui/ModalFooter'
import NewDonorModal from './NewDonorModal'
import { api } from '../../services/api'
import { places } from './mockData'
import styles from './DonationModal.module.css'

const today = () => new Date().toISOString().slice(0, 10)

export default function DonationModal({ onClose, onSave }) {
  const [donors, setDonors] = useState([])
  const [donorId, setDonorId] = useState('')
  const [loadError, setLoadError] = useState('')
  const [date, setDate] = useState('')
  const [place, setPlace] = useState(places[0])
  const [showNewDonor, setShowNewDonor] = useState(false)

  useEffect(() => {
    api('/donneurs')
      .then((rows) => {
        setDonors(rows)
        if (rows.length) setDonorId(String(rows[0].id))
      })
      .catch((e) => setLoadError(e.message))
  }, [])

  const donor = donors.find((d) => String(d.id) === donorId)

  const handleDonorCreated = (d) => {
    setDonors((list) => [...list, d])
    setDonorId(String(d.id))
    setShowNewDonor(false)
  }

  const handleSave = () => {
    onSave({
      donneurId: donor.id,
      donorCode: String(donor.id),
      donor: `${donor.nom} ${donor.prenom}`,
      group: donor.groupe_sanguin,
      date,
      place,
    })
  }

  return (
    <>
      <Modal
        // Échap ne ferme pas ce modal tant que « Nouveau donneur » est ouvert
        onClose={showNewDonor ? () => {} : onClose}
        icon={Droplet}
        title="Enregistrer un don"
      >
        <div className={styles.form}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="don-donor">
              Donneur
            </label>
            <div className={styles.donorRow}>
              <div className={styles.selectWrap}>
                <select
                  id="don-donor"
                  className={styles.input}
                  value={donorId}
                  onChange={(e) => setDonorId(e.target.value)}
                  disabled={!donors.length}
                >
                  {!donors.length && <option value="">Aucun donneur</option>}
                  {donors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nom} {d.prenom} · {d.groupe_sanguin}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className={styles.chevron} />
              </div>
              <button
                type="button"
                className={styles.newDonor}
                onClick={() => setShowNewDonor(true)}
              >
                <UserPlus size={14} /> Nouveau donneur
              </button>
            </div>
            {loadError && <span className={styles.error}>{loadError}</span>}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="don-group">
              Groupe sanguin
            </label>
            <input
              id="don-group"
              className={`${styles.input} ${styles.readonly}`}
              value={donor ? donor.groupe_sanguin : ''}
              placeholder="Choisissez un donneur"
              readOnly
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="don-date">
              Date
            </label>
            <input
              id="don-date"
              type="date"
              className={styles.input}
              max={today()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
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
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className={styles.chevron} />
            </div>
          </div>
        </div>

        <ModalFooter
          onCancel={onClose}
          onConfirm={handleSave}
          confirmDisabled={!date || !donor}
        />
      </Modal>

      {showNewDonor && (
        <NewDonorModal
          onClose={() => setShowNewDonor(false)}
          onCreated={handleDonorCreated}
        />
      )}
    </>
  )
}