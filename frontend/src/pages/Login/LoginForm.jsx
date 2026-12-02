// import { useState } from 'react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Input from '../../components/ui/Input'
import Checkbox from '../../components/ui/Checkbox'
import Button from '../../components/ui/Button'
import styles from './LoginPage.module.css'
import { Eye, EyeOff } from 'lucide-react'

const API_URL = 'http://localhost:3000/api'

export default function LoginForm() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const [showPassword, setShowPassword] = useState(false)
    const [blockedUntil, setBlockedUntil] = useState(0) // heure de fin du blocage
  const [secondsLeft, setSecondsLeft] = useState(0) // secondes restantes

    // Compte à rebours : tant qu'il reste des secondes, le bouton est inactif
  useEffect(() => {
    if (!blockedUntil) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((blockedUntil - Date.now()) / 1000))
      setSecondsLeft(left)
      if (left === 0) {
        setBlockedUntil(0)
        setError('')
      }
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [blockedUntil])

  const bloque = secondsLeft > 0
  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const secondes = String(secondsLeft % 60).padStart(2, '0')


  async function handleSubmit(e) {
  e.preventDefault()
  setError('')

  if (!email.trim() || !password) {
    setError('Veuillez remplir les deux champs')
    return
  }

  setLoading(true)
  try {
    const res = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
    })
    const data = await res.json()

        if (res.status === 429) {
      setBlockedUntil(Date.now() + (data.retry_after || 900) * 1000)
      setError('Trop de tentatives de connexion. Votre accès est temporairement bloqué.')
      return
    }

    if (!res.ok) {
      setError(
        res.status === 401 || res.status === 400
          ? 'Adresse e-mail ou mot de passe incorrect'
          : data.error || 'Erreur de connexion'
      )
      return
    }

    const storage = remember ? localStorage : sessionStorage
    storage.setItem('token', data.token)
    storage.setItem('user', JSON.stringify(data.user))

    switch (data.user.role?.toLowerCase()) {
      case 'administrateur':
        navigate('/dashboard')
        break
      case 'agent_centre':
        navigate('/agent/dashboard')
        break
      case 'medecin':
        navigate('/medecin/dashboard')
        break
      default:
        setError('Rôle utilisateur non reconnu')
        storage.removeItem('token')
        storage.removeItem('user')
    }
  } catch (err) {
    console.error('Erreur login :', err)
    setError('Serveur injoignable')
  } finally {
    setLoading(false)
  }
}


  return (
    // <form className={styles.form} onSubmit={handleSubmit}>
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <header>
        <p className={styles.eyebrow}>BIENVENUE SUR QATRA</p>
        <h2 className={styles.heading}>Connectez-vous</h2>
        <p className={styles.subtitle}>
          Accédez à votre espace de gestion sécurisé.
        </p>
      </header>

      <Input
        label="Adresse e-mail"
        type="email"
        name="email"
        placeholder="utilisateur@bloodtrace.dz"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
       
        
      />


      <div className={styles.passwordField}>
        <Input
          label="Mot de passe"
           type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
  <button
    type="button"
    className={styles.eye}
    onClick={() => setShowPassword((v) => !v)}
    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
    aria-pressed={showPassword}
  >
    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
  </button>
</div>

      <Checkbox
        label="Se souvenir de moi"
        checked={remember}
        onChange={(e) => setRemember(e.target.checked)}
      />

     {error && <p className="field__error" role="alert">{error}</p>}
  
            <Button type="submit" withArrow disabled={loading || bloque}>
        {bloque ? `Réessayez dans ${minutes}:${secondes}` : loading ? 'Connexion…' : 'Se connecter'}
      </Button>
    </form>
  )
}