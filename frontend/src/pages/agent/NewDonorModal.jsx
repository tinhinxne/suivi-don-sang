import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import Input from '../../components/ui/Input'
import styles from '../../components/ui/Modal.module.css'
import { api } from '../../services/api'
import { ilYa, AGE_MIN, AGE_MAX, validerDateNaissance } from './dateRules'

const GROUPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const TEL_RE = /^[0-9+ ]{8,20}$/

const norm = (s) =>
  String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export default function NewDonorModal({
  onClose,
  onCreated,
  onSelectExisting,
  initialNom = '',
  donors = [],
}) {
  const [form, setForm] = useState({
    nom: initialNom,
    prenom: '',
    date_naissance: '',
    sexe: 'F',
    telephone: '',
    groupe_sanguin: 'O+',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [doublon, setDoublon] = useState(null)
  const [busy, setBusy] = useState(false)

  function set(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (busy) return

    const next = {}
    if (!form.nom.trim()) next.nom = 'Saisissez le nom.'
    if (!form.prenom.trim()) next.prenom = 'Saisissez le prénom.'
    const errNaissance = validerDateNaissance(form.date_naissance)
    if (errNaissance) next.date_naissance = errNaissance
    if (form.telephone.trim() && !TEL_RE.test(form.telephone.trim()))
      next.telephone = 'Numéro invalide (8 à 20 chiffres).'
    setErrors(next)
    setServerError('')
    setDoublon(null)
    if (Object.keys(next).length) return

    // Doublon : même nom + prénom + date de naissance
    const existant = donors.find(
      (d) =>
        norm(d.nom) === norm(form.nom) &&
        norm(d.prenom) === norm(form.prenom) &&
        String(d.date_naissance).slice(0, 10) === form.date_naissance,
    )
    if (existant) {
      setDoublon(existant)
      return
    }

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
        <Input label="Date de naissance" type="date"
          min={ilYa(AGE_MAX)} max={ilYa(AGE_MIN)}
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

        {doublon && (
          <p className="field__error" role="alert">
            Ce donneur existe déjà ({doublon.nom} {doublon.prenom}, {doublon.groupe_sanguin}).{' '}
            <button type="button" className={styles.confirm}
              onClick={() => onSelectExisting?.(doublon)}>
              Le sélectionner
            </button>
          </p>
        )}
        {serverError && <p className="field__error" role="alert">{serverError}</p>}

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