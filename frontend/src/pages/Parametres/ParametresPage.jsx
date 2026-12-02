import { useState } from 'react'
import PageHeader from '../../components/layout/PageHeader'
import layout from '../../components/layout/Layout.module.css'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import { api, getUser, saveUser } from '../../services/api'
import styles from './Parametres.module.css'
import { CheckCircle2, AlertCircle, KeyRound } from 'lucide-react'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const ACCUEIL = {
  administrateur: '/dashboard',
  agent_centre: '/agent/dashboard',
  medecin: '/medecin/dashboard',
}

function erreurMotDePasse(mdp) {
  if (mdp.length < 12 || mdp.length > 72) return 'Entre 12 et 72 caractères'
  if (!/[A-Z]/.test(mdp)) return 'Au moins une majuscule'
  if (!/[0-9]/.test(mdp)) return 'Au moins un chiffre'
  if (!/[^A-Za-z0-9]/.test(mdp)) return 'Au moins un symbole'
  return null
}
function Message({ msg }) {
  if (!msg) return null
  const Icone = msg.type === 'ok' ? CheckCircle2 : AlertCircle
  return (
    <p className={msg.type === 'ok' ? styles.ok : styles.ko} role="status">
      <Icone size={18} aria-hidden="true" />
      <span>{msg.text}</span>
    </p>
  )
}

export default function ParametresPage() {
  const user = getUser()

  // --- Informations personnelles ---
  const [nom, setNom] = useState(user?.nom || '')
  const [email, setEmail] = useState(user?.email || '')
  const [infoErrors, setInfoErrors] = useState({})
  const [infoMsg, setInfoMsg] = useState(null)
  const [infoBusy, setInfoBusy] = useState(false)

  async function saveInfo(e) {
    e.preventDefault()
    const errs = {}
    if (!nom.trim()) errs.nom = 'Le nom est obligatoire'
    if (!EMAIL_RE.test(email.trim())) errs.email = 'Email invalide'
    setInfoErrors(errs)
    setInfoMsg(null)
    if (Object.keys(errs).length) return

    setInfoBusy(true)
    try {
      const maj = await api('/auth/me', {
        method: 'PATCH',
        body: { nom: nom.trim(), email: email.trim() },
      })
      const nomChange = maj.nom !== user.nom
      saveUser({ ...user, nom: maj.nom, email: maj.email })
      setInfoMsg({ type: 'ok', text: 'Informations enregistrées.' })
      // Le nom affiché en haut à droite est lu au chargement : on recharge s'il a changé
      if (nomChange) setTimeout(() => window.location.reload(), 900)
    } catch (err) {
      setInfoMsg({ type: 'ko', text: err.message })
    } finally {
      setInfoBusy(false)
    }
  }

  // --- Mot de passe ---
  const [ancien, setAncien] = useState('')
  const [nouveau, setNouveau] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pwdErrors, setPwdErrors] = useState({})
  const [pwdMsg, setPwdMsg] = useState(null)
  const [pwdBusy, setPwdBusy] = useState(false)

  async function savePassword(e) {
    e.preventDefault()
    const errs = {}
    if (!ancien) errs.ancien = 'Ancien mot de passe requis'
    // if (nouveau.length < 8) errs.nouveau = '8 caractères minimum'
    const problemeMdp = erreurMotDePasse(nouveau)
if (problemeMdp) errs.nouveau = problemeMdp

    if (confirm !== nouveau) errs.confirm = 'Les mots de passe ne correspondent pas'
    setPwdErrors(errs)
    setPwdMsg(null)
    if (Object.keys(errs).length) return

    setPwdBusy(true)
    try {
      await api('/auth/me/password', {
        method: 'PATCH',
        body: { ancien_password: ancien, nouveau_password: nouveau },
      })
      setAncien('')
      setNouveau('')
      setConfirm('')
      // setPwdMsg({ type: 'ok', text: 'Mot de passe modifié.' })

            setPwdMsg({ type: 'ok', text: 'Mot de passe modifié.' })
      if (user?.must_change_password) {
        saveUser({ ...user, must_change_password: false })
        // rechargement complet : les pages se rechargent avec un compte débloqué
        setTimeout(() => { window.location.href = ACCUEIL[user.role] || '/' }, 1200)
      }


    } catch (err) {
      setPwdMsg({ type: 'ko', text: err.message })
    } finally {
      setPwdBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Paramètres" subtitle="Gérez vos informations personnelles et votre mot de passe" />

      <div className={layout.content}>
                {user?.must_change_password && (
          <div className={styles.bandeau} role="alert">
            <KeyRound className={styles.bandeauIcone} size={16} aria-hidden="true" />
            <p className={styles.bandeauTexte}>
              <strong>Mot de passe provisoire.</strong> Remplacez-le pour accéder à l'application.
            </p>
          </div>
        )}

        <div className={styles.grid}>
          <section className={styles.card}>
            <h2 className={styles.title}>Informations personnelles</h2>
            <p className={styles.sub}>Votre nom et votre adresse email de connexion</p>
            <form onSubmit={saveInfo} className={styles.form} noValidate>
              <Input label="Nom complet" value={nom} error={infoErrors.nom}
                onChange={(e) => setNom(e.target.value)} autoComplete="name" />
              <Input label="Email" type="email" value={email} error={infoErrors.email}
                onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              <Message msg={infoMsg} />
              <Button type="submit" disabled={infoBusy}>
                {infoBusy ? 'Enregistrement…' : 'Enregistrer'}
              </Button>
            </form>
          </section>

          <section className={styles.card}>
            <h2 className={styles.title}>Mot de passe</h2>
            <p className={styles.sub}>12 caractères minimum, avec une majuscule, un chiffre et un symbole</p>
            <form onSubmit={savePassword} className={styles.form} noValidate>
              <Input label="Ancien mot de passe" type="password" value={ancien}
                error={pwdErrors.ancien} onChange={(e) => setAncien(e.target.value)}
                autoComplete="current-password" />
              <Input label="Nouveau mot de passe" type="password" value={nouveau}
                error={pwdErrors.nouveau} onChange={(e) => setNouveau(e.target.value)}
                autoComplete="new-password" />
              <Input label="Confirmer le nouveau mot de passe" type="password" value={confirm}
                error={pwdErrors.confirm} onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password" />
              <Message msg={pwdMsg} />
              <Button type="submit" disabled={pwdBusy}>
                {pwdBusy ? 'Modification…' : 'Modifier le mot de passe'}
              </Button>
            </form>
          </section>
        </div>
      </div>
    </>
  )
}