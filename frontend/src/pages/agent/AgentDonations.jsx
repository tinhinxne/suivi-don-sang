import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Droplet, ChevronRight } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import BloodTag from '../../components/ui/BloodTag'
import Button from '../../components/ui/Button'
import StatusBadge from '../../components/ui/StatusBadge'
import DonationModal from './DonationModal'
import { formatDate } from './formatDate'
import { api } from '../../services/api'
import styles from './AgentDonations.module.css'

// Statut de la base -> statut utilisé par l'interface
const STATUT_UI = {
  enregistre: 'pending',
  en_analyse: 'pending',
  valide: 'accepted',
  rejete: 'rejected',
  stocke: 'available',
  reserve: 'reserved',
  distribue: 'distributed',
}

const pad = (n) => String(n).padStart(4, '0')

// Ligne renvoyée par GET /dons -> objet utilisé par la page
function versDon(r) {
  const jour = String(r.date_collecte).slice(0, 10) // '2026-03-12'
  return {
    id: `POCHE-${jour.slice(0, 4)}-${pad(r.id_poche)}`,
    pocheId: r.id_poche,
    chainId: r.chain_id,
    donorCode: `DON-${pad(r.donneur_id)}`,
    donor: r.donneur,
    date: formatDate(jour),
    time: String(r.date_collecte).slice(11, 16),
    place: r.lieu,
    group: r.groupe_sanguin,
    status: STATUT_UI[r.statut],
    collector: r.agent,
  }
}

export default function AgentDonations() {
  const navigate = useNavigate()
  const [donations, setDonations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showModal, setShowModal] = useState(false)
    const [recherche, setRecherche] = useState('')


    const [reload, setReload] = useState(0) // +1 = recharger la liste

  useEffect(() => {
    api('/dons')
      .then((rows) => {
        setDonations(rows.map(versDon))
        setError('')
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [reload])

  // Enregistre le don (base + blockchain), puis recharge la liste.
  // Si ça échoue, l'erreur remonte au formulaire qui l'affiche.
  const handleSave = async ({ donneurId, date, place }) => {
    const heure = new Date().toTimeString().slice(0, 8) // HH:MM:SS
    await api('/dons', {
      method: 'POST',
      body: { donneur_id: donneurId, lieu: place, date_collecte: `${date}T${heure}` },
    })
    setShowModal(false)
    // await charger()
        setReload((n) => n + 1)
  }


    // Sans accents ni majuscules : « amina » trouve « Amîna »
  const norm = (s) =>
    String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const q = norm(recherche.trim())
  const visibles = donations.filter(
    (d) => !q || norm(`${d.id} ${d.donor} ${d.donorCode}`).includes(q)
  )

  return (
    <>
      <PageHeader
        title="Dons"
        subtitle="Enregistrez et consultez les dons"
      />

      <div className={styles.content}>
        <div className={styles.head}>
          <div>
            <h2 className={styles.title}>Registre des dons</h2>
            <p className={styles.sub}>
              Identifiants et état courant des poches.
            </p>
          </div>
          <Button
            icon={Plus}
            className={styles.addBtn}
            onClick={() => setShowModal(true)}
          >
            Enregistrer un don
          </Button>
        </div>

                {donations.length > 0 && (
          <input
            className={styles.searchField}
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un donneur ou un n° de poche"
            aria-label="Rechercher un don"
          />
        )}
        {donations.length > 0 && visibles.length === 0 && (
          <p className={styles.sub}>Aucun don ne correspond à « {recherche.trim()} ».</p>
        )}




        {loading && <p className={styles.sub}>Chargement…</p>}
        {error && <p className={styles.sub}>{error}</p>}
        {!loading && !error && donations.length === 0 && (
          <p className={styles.sub}>Aucun don enregistré pour le moment.</p>
        )}

        {donations.length > 0 && (
          <div className={styles.table}>
            <div className={`${styles.row} ${styles.thead}`}>
              <span>Identifiant</span>
              <span>Donneur</span>
              <span>Date</span>
              <span>Lieu</span>
              <span>Groupe</span>
              <span>État</span>
              <span />
            </div>

           {visibles.map((d) => (
              <button
                key={d.pocheId}
                type="button"
                className={`${styles.row} ${styles.item}`}
                onClick={() => navigate(`/agent/dons/${d.id}`, { state: { donation: d } })}
              >
                <span className={styles.idCell}>
                  <Droplet size={12} className={styles.drop} />
                  {d.id}
                </span>
                <span className={styles.cell}>{d.donor}</span>
                <span className={styles.cell}>{d.date}</span>
                <span className={styles.cell}>{d.place}</span>
                <span>
                  <BloodTag group={d.group} />
                </span>
                <span>
                  <StatusBadge status={d.status} />
                </span>
                <ChevronRight size={14} className={styles.chevron} />
              </button>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <DonationModal
          onClose={() => setShowModal(false)}
          onSave={handleSave}
        />
      )}
    </>
  )
}