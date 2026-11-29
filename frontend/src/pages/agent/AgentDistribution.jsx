import { useEffect, useState } from 'react'
import { Truck, ChevronDown } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import BloodTag from '../../components/ui/BloodTag'
import Button from '../../components/ui/Button'
import { formatDate } from './formatDate'
import { isoLocal } from './dateRules'
import { api } from '../../services/api'
import styles from './AgentDistribution.module.css'

const pad = (n) => String(n).padStart(4, '0')

// Demande de l'API -> objet utilisé par la page
function versDemande(d) {
  return {
    id: d.id,
    ref: `DEM-${String(d.date_demande).slice(0, 4)}-${pad(d.id)}`,
    hospital: d.hopital,
    group: d.groupe_sanguin,
    // poches encore à fournir (une demande partielle en a déjà reçu)
    remaining: d.quantite - Number(d.nb_distribuees),
  }
}

// Poche stockée compatible -> objet utilisé par la page
function versPoche(r) {
  const jour = String(r.date_collecte).slice(0, 10)
  return {
    id: `POCHE-${jour.slice(0, 4)}-${pad(r.id_poche)}`,
    pocheId: r.id_poche,
    group: r.groupe_sanguin,
    date: formatDate(jour),
  }
}

export default function AgentDistribution() {
  const [requests, setRequests] = useState([])
  const [bags, setBags] = useState([])
  const [chosenId, setChosenId] = useState('')
  const [date, setDate] = useState(isoLocal())
  const [selected, setSelected] = useState([]) // identifiants des poches cochées
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [reload, setReload] = useState(0) // +1 = recharger

  // La demande affichée : celle choisie, sinon la première de la liste
  const requestId = requests.some((r) => r.id === chosenId)
    ? chosenId
    : (requests[0]?.id ?? '')
  const request = requests.find((r) => r.id === requestId)
  const compatible = requestId ? bags : []
  const limit = request?.remaining ?? 0
  const canConfirm = Boolean(request && date && selected.length > 0) && !submitting

  // Demandes acceptées ou partiellement satisfaites
  useEffect(() => {
    api('/demandes')
      .then((rows) => {
        setRequests(
          rows
            .filter((d) => d.statut === 'acceptee' || d.statut === 'partielle')
            .map(versDemande)
        )
        setError('')
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [reload])

  // Poches en stock compatibles avec la demande choisie
  useEffect(() => {
    if (!requestId) return
    api(`/distributions/poches-disponibles/${requestId}`)
      .then((rows) => setBags(rows.map(versPoche)))
      .catch((e) => setError(e.message))
  }, [requestId, reload])

  const handleRequestChange = (e) => {
    setChosenId(Number(e.target.value))
    setSelected([])
  }

  // On ne peut pas sélectionner plus de poches que la quantité restante
  const toggle = (pocheId) => {
    setSelected((prev) => {
      if (prev.includes(pocheId)) return prev.filter((x) => x !== pocheId)
      return prev.length < limit ? [...prev, pocheId] : prev
    })
  }

  // Distribution : base + blockchain
  const handleConfirm = async () => {
    setError('')
    setSubmitting(true)
    try {
      const heure = new Date().toTimeString().slice(0, 8)
      await api('/distributions', {
        method: 'POST',
        body: {
          demande_id: request.id,
          poche_ids: selected,
          date_distribution: `${date}T${heure}`,
        },
      })
      setSelected([])
      setDate(isoLocal())
    } catch (e) {
      setError(e.message)
    }
    setSubmitting(false)
    setReload((n) => n + 1)
  }

  return (
    <>
      <PageHeader
        title="Distribution"
        subtitle="Affectez les poches aux demandes acceptées"
      />

      <div className={styles.content}>
        {/* Formulaire */}
        <section className={styles.card}>
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>Préparer la distribution</h2>
            <p className={styles.cardSub}>Sélectionnez une demande acceptée.</p>
          </div>

          {loading && <p className={styles.empty}>Chargement…</p>}
          {error && <p className={styles.empty}>{error}</p>}

          <div className={styles.form}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="dist-request">
                Demande
              </label>
              <div className={styles.selectWrap}>
                <select
                  id="dist-request"
                  className={styles.input}
                  value={requestId}
                  onChange={handleRequestChange}
                  disabled={requests.length === 0}
                >
                  {requests.length === 0 && (
                    <option value="">Aucune demande acceptée</option>
                  )}
                  {requests.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.ref} · {r.hospital} · {r.group}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className={styles.chevron} />
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="dist-hospital">
                Hôpital
              </label>
              <input
                id="dist-hospital"
                className={styles.input}
                value={request?.hospital ?? ''}
                readOnly
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="dist-date">
                Date
              </label>
              <input
                id="dist-date"
                type="date"
                className={styles.input}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>
        </section>

        {/* Poches compatibles */}
        <section className={styles.card}>
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>Poches spécifiques</h2>
            <p className={styles.cardSub}>{compatible.length} compatible(s)</p>
          </div>

          <div className={styles.bags}>
            {compatible.length === 0 ? (
              <p className={styles.empty}>Aucune poche compatible en stock.</p>
            ) : (
              <ul className={styles.list}>
                {compatible.map((b) => {
                  const checked = selected.includes(b.pocheId)
                  const blocked = !checked && selected.length >= limit
                  return (
                    <li key={b.pocheId}>
                      <label
                        className={`${styles.bag} ${blocked ? styles.blocked : ''}`}
                      >
                        <input
                          type="checkbox"
                          className={styles.check}
                          checked={checked}
                          disabled={blocked}
                          onChange={() => toggle(b.pocheId)}
                        />
                        <span className={styles.bagId}>{b.id}</span>
                        <BloodTag group={b.group} />
                        <span className={styles.bagDate}>{b.date}</span>
                      </label>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className={styles.footer}>
            <span className={styles.counter}>
              {selected.length}/{limit} sélectionnée(s)
            </span>
            <Button
              icon={Truck}
              className={styles.confirm}
              onClick={handleConfirm}
              disabled={!canConfirm}
            >
              {submitting ? 'Distribution en cours…' : 'Confirmer la distribution'}
            </Button>
          </div>
        </section>
      </div>
    </>
  )
}