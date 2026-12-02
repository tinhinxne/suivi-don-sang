import { useEffect, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import BloodTag from '../../components/ui/BloodTag'
import { formatDate } from './formatDate'
import { api } from '../../services/api'
import styles from './AgentStock.module.css'

// En dessous de ce nombre, la carte passe en bordeaux (stock bas)
const LOW_STOCK = 5

const GROUPES = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-']

const STATUS = {
  available: { label: 'Disponible', className: styles.available },
  reserved: { label: 'Réservée', className: styles.reserved },
  distributed: { label: 'Distribuée', className: styles.distributed },
}

// Statut de la base -> statut utilisé par l'interface
const STATUT_UI = { stocke: 'available', reserve: 'reserved', distribue: 'distributed' }

const pad = (n) => String(n).padStart(4, '0')

// Ligne renvoyée par GET /poches -> objet utilisé par la page
function versPoche(r) {
  const jour = String(r.date_collecte).slice(0, 10)
  return {
    id: `POCHE-${jour.slice(0, 4)}-${pad(r.id_poche)}`,
    pocheId: r.id_poche,
    group: r.groupe_sanguin,
    date: formatDate(jour),
    status: STATUT_UI[r.statut],
  }
}

export default function AgentStock() {
  const [counts, setCounts] = useState({})
  const [poches, setPoches] = useState([])
  const [pending, setPending] = useState([]) // poches validées, pas encore en stock
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState([]) // poches qui viennent d'être mises en stock




  const [reload, setReload] = useState(0) // +1 = recharger la page

  useEffect(() => {
    Promise.all([
      api('/poches/stock'),
      api('/poches?statut=stocke,reserve,distribue'),
      api('/poches?statut=valide'),
    ])
      .then(([stock, liste, valides]) => {
        const c = Object.fromEntries(GROUPES.map((g) => [g, 0]))
        stock.forEach((s) => { c[s.groupe_sanguin] = Number(s.nb_poches) })
        setCounts(c)
        setPoches(liste.map(versPoche))
        setPending(valides.map(versPoche))
        setLoadError('')
      })
      .catch((e) => setLoadError(e.message))
      .finally(() => setLoading(false))
  }, [reload])



    // La confirmation disparaît toute seule après 6 secondes
  useEffect(() => {
    if (added.length === 0) return
    const t = setTimeout(() => setAdded([]), 6000)
    return () => clearTimeout(t)
  }, [added])

  // Met en stock toutes les poches validées (base + blockchain), une par une
   const handleAddToStock = async () => {
    setActionError('')
    setAdded([])
    setAdding(true)
    let echecs = 0
    let message = ''
    const reussies = []
    for (const p of pending) {
      try {
        await api(`/poches/${p.pocheId}/stocker`, { method: 'PATCH' })
        reussies.push(p)
      } catch (e) {
        echecs += 1
        message = message || e.message
      }
    }
    if (echecs > 0) {
      setActionError(`${echecs} poche(s) n'ont pas pu être ajoutées : ${message}`)
    }
    setAdded(reussies)
    setAdding(false)
    setReload((n) => n + 1)
  }



  const visible =
    filter === 'all' ? poches : poches.filter((p) => p.status === filter)

  return (
    <>
      <PageHeader
        title="Stock"
        subtitle="Poches disponibles par groupe sanguin"
      />

      <div className={styles.content}>
        {loading && <div className={styles.empty}>Chargement…</div>}
        {loadError && <div className={styles.empty}>{loadError}</div>}

        <div className={styles.cards}>
          {Object.entries(counts).map(([group, count]) => (
            <div
              key={group}
              className={`${styles.card} ${
                count < LOW_STOCK ? styles.low : styles.ok
              }`}
            >
              <BloodTag group={group} />
              <div>
                <div className={styles.count}>{count}</div>
                <div className={styles.countLabel}>poches disponibles</div>
              </div>
            </div>
          ))}
        </div>

        {actionError && <div className={styles.empty}>{actionError}</div>}


                {added.length > 0 && (
          <div className={styles.banner}>
            <Check size={15} strokeWidth={2} className={styles.bannerIcon} />
            <div className={styles.bannerText}>
              <div className={styles.bannerTitle}>
                {added.length} poche(s) ajoutée(s) au stock
              </div>
              {added.slice(0, 5).map((p) => (
                <div key={p.pocheId} className={styles.bannerSub}>
                  {p.id} · {p.group}
                </div>
              ))}
              {added.length > 5 && (
                <div className={styles.bannerSub}>… et {added.length - 5} autre(s)</div>
              )}
            </div>
          </div>
        )}

        {pending.length > 0 && (
          <div className={styles.banner}>
            <Check size={15} strokeWidth={2} className={styles.bannerIcon} />
            <div className={styles.bannerText}>
              <div className={styles.bannerTitle}>
                {pending.length} poche(s) acceptée(s) à ajouter au stock
              </div>
              {/* <div className={styles.bannerSub}>Analyse terminée.</div> */}
                            <div className={styles.bannerSub}>Analyse terminée.</div>
              {pending.slice(0, 5).map((p) => (
                <div key={p.pocheId} className={styles.bannerSub}>
                  {p.id} · {p.group} · collectée le {p.date}
                </div>
              ))}
              {pending.length > 5 && (
                <div className={styles.bannerSub}>
                  … et {pending.length - 5} autre(s)
                </div>
              )}


            </div>
            <button
              className={styles.bannerBtn}
              onClick={handleAddToStock}
              disabled={adding}
            >
              {adding ? 'Ajout en cours…' : 'Ajouter au stock'}
            </button>
          </div>
        )}

        <section className={styles.table}>
          <div className={styles.tableHead}>
            <h2 className={styles.tableTitle}>Poches en stock</h2>

            <div className={styles.selectWrap}>
              <select
                className={styles.select}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                aria-label="Filtrer par état"
              >
                <option value="all">Tous</option>
                <option value="available">Disponible</option>
                <option value="reserved">Réservée</option>
                <option value="distributed">Distribuée</option>
              </select>
              <ChevronDown size={14} className={styles.chevron} />
            </div>
          </div>

          <div className={`${styles.row} ${styles.head}`}>
            <span>Poche</span>
            <span>Groupe</span>
            <span>Date</span>
            <span>État</span>
          </div>

          {visible.length === 0 && (
            <div className={styles.empty}>Aucune poche pour ce filtre.</div>
          )}

          {visible.map((p) => (
            <div key={p.pocheId} className={styles.row}>
              <span className={styles.id}>{p.id}</span>
              <span>
                <BloodTag group={p.group} />
              </span>
              <span className={styles.cell}>{p.date}</span>
              <span>
                <span className={`${styles.pill} ${STATUS[p.status].className}`}>
                  {STATUS[p.status].label}
                </span>
              </span>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}