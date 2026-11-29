import { useState } from 'react'
import { Droplet } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import styles from './AnalysisModal.module.css'

const GROUPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

export default function GroupModal({ poche, onClose, onSave }) {
  const [group, setGroup] = useState(poche.group)
  const [motif, setMotif] = useState('')
  const [saving, setSaving] = useState(false)

  const canSave = group !== poche.group && motif.trim() !== '' && !saving

  const handleSave = () => {
    if (!canSave) return
    setSaving(true)
    onSave({ group, motif: motif.trim() })
  }

  return (
    <Modal
      onClose={onClose}
      icon={Droplet}
      title="Corriger le groupe sanguin"
      subtitle={`${poche.id} · actuellement ${poche.group}`}
    >
      <label className={styles.label} htmlFor="group-new">
        Nouveau groupe sanguin
      </label>
      <select
        id="group-new"
        className={styles.textarea}
        value={group}
        onChange={(e) => setGroup(e.target.value)}
      >
        {GROUPES.map((g) => (
          <option key={g} value={g}>{g}</option>
        ))}
      </select>

      <label className={styles.label} htmlFor="group-motif">
        Motif de la correction (obligatoire)
      </label>
      <textarea
        id="group-motif"
        className={styles.textarea}
        rows={3}
        value={motif}
        placeholder="Ex. : erreur de saisie"
        onChange={(e) => setMotif(e.target.value)}
      />

      <div className={styles.footer}>
        <button type="button" className={styles.cancel} onClick={onClose}>
          Annuler
        </button>
        <button
          type="button"
          className={styles.save}
          onClick={handleSave}
          disabled={!canSave}
        >
          Enregistrer
        </button>
      </div>
    </Modal>
  )
}