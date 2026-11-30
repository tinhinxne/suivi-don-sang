import { useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import Input from '../../components/ui/Input'
import styles from '../../components/ui/Modal.module.css'
import { api } from '../../services/api'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function CreateAccountModal({ roles, onClose, onCreate }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: 'Qatra@2026',
    role: 'medecin',
    hospitalId: '',
  })
  const [errors, setErrors] = useState({})
  const [hospitals, setHospitals] = useState([])
  const [loadError, setLoadError] = useState('')
  const isDoctor = form.role === 'medecin'
  // null : le mini-formulaire d'ajout d'hôpital est fermé
  const [newHospital, setNewHospital] = useState(null)
  const [addError, setAddError] = useState('')
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    api('/hopitaux')
      .then(setHospitals)
      .catch((e) => setLoadError(e.message))
  }, [])

  function set(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  }

  function setHospitalField(field) {
    return (e) => setNewHospital((h) => ({ ...h, [field]: e.target.value }))
  }

  function closeNewHospital() {
    setNewHospital(null)
    setAddError('')
  }

  async function addHospital() {
    const nom = newHospital.nom.trim()
    const ville = newHospital.ville.trim()
    if (!nom || !ville) {
      setAddError('Saisissez le nom et la ville.')
      return
    }
    setAdding(true)
    try {
      const { id } = await api('/hopitaux', { method: 'POST', body: { nom, ville } })
      setHospitals((list) =>
        [...list, { id, nom, ville }].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
      )
      setForm((f) => ({ ...f, hospitalId: String(id) }))
      setErrors((er) => ({ ...er, hospital: undefined }))
      closeNewHospital()
    } catch (e) {
      setAddError(e.message)
    } finally {
      setAdding(false)
    }
  }

  // Entrée ajoute l'hôpital au lieu de créer le compte
  function onHospitalKey(e) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (!adding) addHospital()
  }

  function handleSubmit(e) {
    e.preventDefault()
    const next = {}
    if (!form.name.trim()) next.name = 'Saisissez le nom complet.'
    if (!EMAIL_RE.test(form.email)) next.email = 'Saisissez une adresse e-mail valide.'
    if (form.password.length < 8) next.password = '8 caractères minimum.'
    if (isDoctor && newHospital) {
      setAddError('Cliquez sur « Ajouter l’hôpital » ou revenez à la liste.')
      return
    }
    if (isDoctor && !form.hospitalId) next.hospital = 'Choisissez l’hôpital du médecin.'
    setErrors(next)
    if (Object.keys(next).length) return
    onCreate({
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      role: form.role,
      hospitalId: isDoctor ? Number(form.hospitalId) : null,
    })
  }

  return (
    <Modal
      onClose={onClose}
      icon={Users}
      title="Créer un compte personnel"
      subtitle="Le mot de passe temporaire devra être changé à la première connexion."
    >
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <Input
          label="Nom complet"
          value={form.name}
          onChange={set('name')}
          error={errors.name}
          autoFocus
        />
        <Input
          label="Adresse e-mail"
          type="email"
          placeholder="nom@bloodtrace.dz"
          value={form.email}
          onChange={set('email')}
          error={errors.email}
        />
        <Input
          label="Mot de passe temporaire"
          value={form.password}
          onChange={set('password')}
          error={errors.password}
        />

        <div className="field">
          <label className="field__label" htmlFor="role">Rôle</label>
          <select id="role" className="field__input" value={form.role} onChange={set('role')}>
            {roles.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </div>

        {isDoctor && !newHospital && (
          <div className="field">
            <label className="field__label" htmlFor="hospital">Hôpital</label>
            <select
              id="hospital"
              className="field__input"
              value={form.hospitalId}
              onChange={set('hospitalId')}
              aria-invalid={errors.hospital ? 'true' : undefined}
            >
              <option value="" disabled>Choisissez un hôpital</option>
              {hospitals.map((h) => (
                <option key={h.id} value={h.id}>{h.nom}</option>
              ))}
            </select>
            {(errors.hospital || loadError) && (
              <span className="field__error">{errors.hospital || loadError}</span>
            )}
            <button
              type="button"
              className={styles.cancel}
              onClick={() => setNewHospital({ nom: '', ville: '' })}
            >
              + Ajouter un hôpital
            </button>
          </div>
        )}

        {isDoctor && newHospital && (
          <div className={styles.group}>
            <Input
              label="Nom du nouvel hôpital"
              value={newHospital.nom}
              onChange={setHospitalField('nom')}
              onKeyDown={onHospitalKey}
              maxLength={150}
              autoFocus
            />
            <Input
              label="Ville"
              value={newHospital.ville}
              onChange={setHospitalField('ville')}
              onKeyDown={onHospitalKey}
              maxLength={100}
              error={addError}
            />
            <div className={styles.actions}>
              <button type="button" className={styles.cancel} onClick={closeNewHospital}>
                Retour à la liste
              </button>
              <button type="button" className={styles.confirm} onClick={addHospital} disabled={adding}>
                Ajouter l’hôpital
              </button>
            </div>
          </div>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.cancel} onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className={styles.confirm}>
            Créer le compte
          </button>
        </div>
      </form>
    </Modal>
  )
}