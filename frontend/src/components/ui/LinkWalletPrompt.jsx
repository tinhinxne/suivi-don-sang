import { useEffect, useState } from 'react'
import { Wallet } from 'lucide-react'
import Modal from './Modal'
import styles from './Modal.module.css'
import { api, getUser } from '../../services/api'

const CHAIN_ID_HEX = '0x7a69' // 31337 : réseau Hardhat Local

// Texte en hexadécimal, comme l'attend personal_sign
const versHex = (texte) =>
  '0x' + Array.from(new TextEncoder().encode(texte)).map((b) => b.toString(16).padStart(2, '0')).join('')

// Demande une seule fois à un agent de lier son compte MetaMask.
// Rien ne s'affiche si le compte est déjà lié ou si l'utilisateur n'est pas agent.
export default function LinkWalletPrompt() {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const user = getUser()
    if (user?.role !== 'agent_centre') return
    api('/auth/me')
      .then((me) => { if (!me.adresse_blockchain) setOpen(true) })
      .catch(() => {})
  }, [])

  async function lier() {
    setError('')
    if (!window.ethereum) {
      setError('MetaMask n’est pas installé dans ce navigateur.')
      return
    }
    setBusy(true)
    try {
      const chainId = await window.ethereum.request({ method: 'eth_chainId' })
      if (chainId !== CHAIN_ID_HEX) {
        setError('Choisissez le réseau « Hardhat Local » dans MetaMask.')
        return
      }

      // MetaMask affiche la liste de ses comptes : il faut les cocher tous
      await window.ethereum.request({
        method: 'wallet_requestPermissions',
        params: [{ eth_accounts: {} }],
      })
      const comptes = await window.ethereum.request({ method: 'eth_accounts' })

      // Le serveur choisit un compte libre qui a le rôle d'agent
      const { adresse } = await api('/auth/me/wallet/libre', {
        method: 'POST',
        body: { adresses: comptes },
      })

      // Cette phrase doit être identique à celle du backend (routes/auth.js)
      const message = `Qatra - lier le compte ${getUser().id} a l'adresse ${adresse}`
      const signature = await window.ethereum.request({
        method: 'personal_sign',
        params: [versHex(message), adresse],
      })
      await api('/auth/me/wallet', { method: 'POST', body: { address: adresse, signature } })
      setOpen(false)
    } catch (e) {
      setError(e.code === 4001 ? 'Demande refusée dans MetaMask.' : e.message)
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  return (
    <Modal
      onClose={() => setOpen(false)}
      icon={Wallet}
      title="Lier votre portefeuille MetaMask"
      subtitle="À faire une seule fois : vos actions sur les dons seront signées avec votre compte."
    >
      <div className={styles.form}>
        <p>Dans MetaMask, cochez tous les comptes puis confirmez. Un compte libre vous sera attribué automatiquement.</p>
        {error && <p role="alert">{error}</p>}
        <div className={styles.actions}>
          <button type="button" className={styles.cancel} onClick={() => setOpen(false)}>
            Plus tard
          </button>
          <button type="button" className={styles.confirm} onClick={lier} disabled={busy}>
            {busy ? 'Signature…' : 'Connecter et signer'}
          </button>
        </div>
      </div>
    </Modal>
  )
}