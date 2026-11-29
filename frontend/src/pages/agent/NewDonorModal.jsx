import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import Input from '../../components/ui/Input'
import styles from '../../components/ui/Modal.module.css'
import { api } from '../../services/api'

const GROUPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const TEL_RE = /^[0-9+ ]{8,20}$/

function age(dateStr) {
  const d = new Date(dateStr)
  const n = new Date()
  let a = n.getFullYear() - d.getFullYear()
  const m = n.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && n.getDate() < d.getDate())) a--
  return a
}

export default function NewDonorModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    nom: '',
    prenom: '',
    date_naissance: '',
    sexe: 'F',
    telephone: '',
    groupe_sanguin: 'O+',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)

  const today = new Date().toISOString().slice(0, 10)

  function set(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const next = {}
    if (!form.nom.trim()) next.nom = 'Saisissez le nom.'
    if (!form.prenom.trim()) next.prenom = 'Saisissez le prénom.'
    if (!form.date_naissance) next.date_naissance = 'Saisissez la date de naissance.'
    else if (form.date_naissance > today) next.date_naissance = 'Date dans le futur.'
    else if (age(form.date_naissance) < 18) next.date_naissance = 'Le donneur doit avoir 18 ans minimum.'
    if (form.telephone.trim() && !TEL_RE.test(form.telephone.trim()))
      next.telephone = 'Numéro invalide (8 à 20 chiffres).'
    setErrors(next)
    setServerError('')
    if (Object.keys(next).length) return

    const payload = {
      nom: form.nom.trim(),
      prenom: form.prenom.trim(),
      date_naissance: form.date_naissance,
      sexe: form.sexe,
      telephone: form.telephone.trim() || null,
      groupe_sanguin: form.groupe_sanguin,
    }

    setBusy(true)
    try {
      const { id } = await api('/donneurs', { method: 'POST', body: payload })
      onCreated({ id, ...payload, dernier_don: null })
    } catch (err) {
      setServerError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      onClose={onClose}
      icon={UserPlus}
      title="Nouveau donneur"
      subtitle="Le donneur sera sélectionné automatiquement après sa création."
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <Input label="Nom" value={form.nom} onChange={set('nom')}
          error={errors.nom} autoFocus />
        <Input label="Prénom" value={form.prenom} onChange={set('prenom')}
          error={errors.prenom} />
        <Input label="Date de naissance" type="date" max={today}
          value={form.date_naissance} onChange={set('date_naissance')}
          error={errors.date_naissance} />

        <div className="field">
          <label className="field__label" htmlFor="donneur-sexe">Sexe</label>
          <select id="donneur-sexe" className="field__input"
            value={form.sexe} onChange={set('sexe')}>
            <option value="F">Femme</option>
            <option value="M">Homme</option>
          </select>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="donneur-groupe">Groupe sanguin</label>
          <select id="donneur-groupe" className="field__input"
            value={form.groupe_sanguin} onChange={set('groupe_sanguin')}>
            {GROUPES.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>

        <Input label="Téléphone (facultatif)" type="tel" value={form.telephone}
          onChange={set('telephone')} error={errors.telephone} />

        {serverError && (
          <p className="field__error" role="alert">{serverError}</p>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.cancel} onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className={styles.confirm} disabled={busy}>
            {busy ? 'Création…' : 'Créer le donneur'}
          </button>
        </div>
      </form>
    </Modal>
  )
}