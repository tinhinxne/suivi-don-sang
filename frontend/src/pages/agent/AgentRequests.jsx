import { useEffect, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import BloodTag from '../../components/ui/BloodTag'
import RequestModal from './RequestModal'
import { api } from '../../services/api'
import styles from './AgentRequests.module.css'

const URGENCY = {
  critical: { label: 'Critique', className: styles.critical },
  urgent: { label: 'Urgente', className: styles.urgent },
  normal: { label: 'Normale', className: styles.normal },
}

const STATUS = {
  pending: { label: 'En attente', className: styles.pending },
  partial: { label: 'Partiellement satisfaite', className: styles.pending },
  accepted: { label: 'Acceptée', className: styles.accepted },
  rejected: { label: 'Refusée', className: styles.rejected },
  distributed: { label: 'Distribuée', className: styles.distributed },
}

const STATUS_MAP = {
  en_attente: 'pending',
  acceptee: 'accepted',
  partielle: 'partial',
  distribuee: 'distributed',
  refusee: 'rejected',
}

const URGENCY_MAP = { critique: 'critical', urgente: 'urgent', normale: 'normal' }

const toRequest = (d) => ({
  id: d.id,
  ref: `DEM-${new Date(d.date_demande.replace(' ', 'T')).getFullYear()}-${String(d.id).padStart(4, '0')}`,
  hospital: d.hopital,
  doctor: d.medecin,
  group: d.groupe_sanguin,
  quantity: d.quantite,
  urgency: URGENCY_MAP[d.urgence],
  date: new Date(d.date_demande.replace(' ', 'T')).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }),
  status: STATUS_MAP[d.statut],
})

export default function AgentRequests() {
  const [requests, setRequests] = useState([])
  const [stock, setStock] = useState({})
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = () =>
    Promise.all([api('/demandes'), api('/poches/stock')])
      .then(([demandes, stockRows]) => {
        setRequests(demandes.map(toRequest))
        setStock(
          Object.fromEntries(stockRows.map((s) => [s.groupe_sanguin, Number(s.nb_poches)]))
        )
        setError('')
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))

  useEffect(() => {
    load()
  }, [])

  const handleSave = async ({ id, decision }) => {
    try {
      await api(`/demandes/${id}/traiter`, {
        method: 'PATCH',
        body: { statut: decision === 'accepted' ? 'acceptee' : 'refusee' },
      })
      setSelected(null)
      await load()
    } catch (e) {
      setError(e.message)
      setSelected(null)
      await load()
    }
  }

  return (
    <>
      <PageHeader
        title="Demandes reçues"
        subtitle="Traitez les demandes hospitalières"
      />

      <div className={styles.content}>
        {error && <p role="alert">{error}</p>}
        {loading && <p>Chargement…</p>}
        {!loading && requests.length === 0 && !error && <p>Aucune demande reçue.</p>}
        <div className={styles.table}>
          <div className={`${styles.row} ${styles.head}`}>
            <span>Référence</span>
            <span>Hôpital</span>
            <span>Médecin</span>
            <span>Groupe</span>
            <span>Quantité</span>
            <span>Urgence</span>
            <span>Date</span>
            <span>Statut</span>
            <span />
          </div>

          {requests.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`${styles.row} ${styles.item}`}
              onClick={() => setSelected(r)}
            >
              <span className={styles.id}>{r.ref}</span>
              <span className={styles.cell}>{r.hospital}</span>
              <span className={styles.cell}>{r.doctor}</span>
              <span>
                <BloodTag group={r.group} />
              </span>
              <span className={styles.cell}>{r.quantity}</span>
              <span>
                <span className={`${styles.pill} ${URGENCY[r.urgency].className}`}>
                  {URGENCY[r.urgency].label}
                </span>
              </span>
              <span className={styles.cell}>{r.date}</span>
              <span>
                <span className={`${styles.pill} ${STATUS[r.status].className}`}>
                  {STATUS[r.status].label}
                </span>
              </span>
              <ChevronRight size={14} className={styles.chevron} />
            </button>
          ))}
        </div>
      </div>

      {selected && (
        <RequestModal
          request={selected}
          stockCounts={stock}
          onClose={() => setSelected(null)}
          onSave={handleSave}
        />
      )}
    </>
  )
}