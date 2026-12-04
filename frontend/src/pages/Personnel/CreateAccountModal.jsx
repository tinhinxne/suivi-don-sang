import { useState } from 'react'
import { Users } from 'lucide-react'
import Modal from '../../components/ui/Modal'
import Input from '../../components/ui/Input'
import styles from '../../components/ui/Modal.module.css'
import HospitalField from './HospitalField'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/


// Mot de passe temporaire aléatoire : 12 caractères, avec majuscule, chiffre et symbole
function genererMotDePasse() {
  const maj = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const min = 'abcdefghijkmnpqrstuvwxyz'
  const chi = '23456789'
  const sym = '!@#$%&*?'
  const tous = maj + min + chi + sym
  const tirer = (s) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length]
  return [tirer(maj), tirer(chi), tirer(sym), ...Array.from({ length: 9 }, () => tirer(tous))].join('')
}




// Sans « account » : création d'un compte. Avec « account » : modification.
export default function CreateAccountModal({ roles, account, onClose, onSave }) {
  const editing = Boolean(account)
  const [form, setForm] = useState({
    name: account?.name ?? '',
    email: account?.email ?? '',
    // password: 'Qatra@2026',
        password: genererMotDePasse(),
    role: account?.role ?? 'medecin',
    hospitalId: account?.hospitalId ? String(account.hospitalId) : '',
  })
  const [errors, setErrors] = useState({})
  const [addingHospital, setAddingHospital] = useState(false)
  const isDoctor = form.role === 'medecin'

  function set(field) {
    return (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  }

  function setHospital(hospitalId) {
    setForm((f) => ({ ...f, hospitalId }))
    setErrors((er) => ({ ...er, hospital: undefined }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    const next = {}
    if (!form.name.trim()) next.name = 'Saisissez le nom complet.'
    if (!EMAIL_RE.test(form.email.trim())) next.email = 'Saisissez une adresse e-mail valide.'
    // if (!editing && form.password.length < 8) next.password = '8 caractères minimum.'

    if (!editing && form.password.length < 8) next.password = '8 caractères minimum.'
    if (isDoctor && addingHospital) {
      alert('Cliquez sur « Ajouter l’hôpital » ou revenez à la liste.')
      return
    }
    if (isDoctor && !form.hospitalId) next.hospital = 'Choisissez l’hôpital du médecin.'
    setErrors(next)
    if (Object.keys(next).length) return
    onSave({
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      role: form.role,
      hospitalId: isDoctor ? Number(form.hospitalId) : null,
    })
  }

  function changeRole(e) {
    set('role')(e)
    setAddingHospital(false)
  }

  return (
    <Modal
      onClose={onClose}
      icon={Users}
      title={editing ? 'Modifier le compte' : 'Créer un compte personnel'}
      subtitle={
        editing
          ? 'Mettez à jour les informations de ce membre du personnel.'
          : 'Le mot de passe temporaire devra être changé à la première connexion.'
      }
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
          placeholder="nom@qatra.dz"
          value={form.email}
          onChange={set('email')}
          error={errors.email}
        />
        {!editing && (
          <Input
            label="Mot de passe temporaire"
            value={form.password}
            onChange={set('password')}
            error={errors.password}
          />
        )}

        <div className="field">
          <label className="field__label" htmlFor="role">Rôle</label>
          <select id="role" className="field__input" value={form.role} onChange={changeRole}>
            {roles.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
        </div>

        {isDoctor && (
          <HospitalField
            value={form.hospitalId}
            onChange={setHospital}
            onAddingChange={setAddingHospital}
            error={errors.hospital}
          />
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.cancel} onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className={styles.confirm}>
            {editing ? 'Enregistrer' : 'Créer le compte'}
          </button>
        </div>
      </form>
    </Modal>
  )
}



