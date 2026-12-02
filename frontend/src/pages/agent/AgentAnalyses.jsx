import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import BloodTag from '../../components/ui/BloodTag'
import AnalysisModal from './AnalysisModal'
import GroupModal from './GroupModal'
import { formatDate } from './formatDate'
import { api } from '../../services/api'
import styles from './AgentAnalyses.module.css'

const pad = (n) => String(n).padStart(4, '0')

// Ligne renvoyée par GET /poches -> objet utilisé par la page
function versPoche(r) {
  const jour = String(r.date_collecte).slice(0, 10)
  return {
    id: `POCHE-${jour.slice(0, 4)}-${pad(r.id_poche)}`,
    pocheId: r.id_poche,
    donneur: r.donneur,
      jour,
    group: r.groupe_sanguin,
    date: formatDate(jour),
    place: r.lieu,
    statut: r.statut, // 'enregistre' | 'en_analyse'
  }
}

export default function AgentAnalyses() {
  const [poches, setPoches] = useState([])
  const [selected, setSelected] = useState(null) // poche dont on saisit le résultat
  const [groupSel, setGroupSel] = useState(null) // poche dont on corrige le groupe
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0) // +1 = recharger la liste
    const [recherche, setRecherche] = useState('')
  const [etat, setEtat] = useState('tous') // 'tous' | 'enregistre' | 'en_analyse'
  const [dateFiltre, setDateFiltre] = useState('')

  useEffect(() => {
    api('/poches?statut=enregistre,en_analyse')
      .then((rows) => setPoches(rows.map(versPoche)))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [reload])

  // Étape 1 : démarrer l'analyse (base + blockchain)
  const demarrer = async (p) => {
    setError('')
    try {
      await api(`/poches/${p.pocheId}/demarrer-analyse`, { method: 'PATCH' })
      setReload((n) => n + 1)
    } catch (e) {
      setError(e.message)
    }
  }

  // Étape 2 : enregistrer le résultat (base + blockchain)
  const handleSave = async ({ result, note }) => {
    setError('')
    try {
      await api(`/poches/${selected.pocheId}/analyses`, {
        method: 'POST',
        body: {
          resultat: result === 'accepted' ? 'conforme' : 'non_conforme',
          remarque: note || undefined,
        },
      })
      setReload((n) => n + 1)
    } catch (e) {
      setError(e.message)
    }
    setSelected(null)
  }

  // Correction du groupe sanguin (avant la validation)
  const handleGroup = async ({ group, motif }) => {
    setError('')
    try {
      await api(`/poches/${groupSel.pocheId}/groupe`, {
        method: 'PATCH',
        body: { groupe_sanguin: group, motif },
      })
      setReload((n) => n + 1)
    } catch (e) {
      setError(e.message)
    }
    setGroupSel(null)
  }
  



    const q = recherche.trim().toLowerCase()
  const visibles = poches.filter((p) => {
    if (etat !== 'tous' && p.statut !== etat) return false
    if (dateFiltre && p.jour !== dateFiltre) return false
    if (q && !`${p.id} ${p.donneur}`.toLowerCase().includes(q)) return false
    return true
  })

  return (
    <>
      <PageHeader
        title="Analyses"
        subtitle="Saisissez les résultats des poches"
      />

      <div className={styles.content}>
        <div className={styles.notice}>
          <ShieldCheck size={15} strokeWidth={1.8} className={styles.noticeIcon} />
          <div>
            <div className={styles.noticeTitle}>Règle de sécurité</div>
            <div className={styles.noticeText}>
              Une poche rejetée ne peut pas être ajoutée au stock ni distribuée.
              Le groupe sanguin n'est plus modifiable une fois l'analyse terminée.
            </div>
          </div>
        </div>

        {loading && <p className={styles.noticeText}>Chargement…</p>}
        {error && <p className={styles.noticeText}>{error}</p>}
        {!loading && poches.length === 0 && (
          <p className={styles.noticeText}>Aucune poche à analyser.</p>
        )}



                {poches.length > 0 && (
          <div className={styles.filters}>
            <input
              className={styles.search}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher un donneur ou un n° de poche"
              aria-label="Rechercher"
            />
            <select
              className={styles.select}
              value={etat}
              onChange={(e) => setEtat(e.target.value)}
              aria-label="Filtrer par état"
            >
              <option value="tous">Tous les états</option>
              <option value="enregistre">À démarrer</option>
              <option value="en_analyse">En cours d'analyse</option>
            </select>
            <input
              className={styles.dateInput}
              type="date"
              value={dateFiltre}
              onChange={(e) => setDateFiltre(e.target.value)}
              aria-label="Date de collecte"
            />
            {(recherche || etat !== 'tous' || dateFiltre) && (
              <button
                className={styles.action}
                onClick={() => { setRecherche(''); setEtat('tous'); setDateFiltre('') }}
              >
                Effacer les filtres
              </button>
            )}
          </div>
        )}
        

        {poches.length > 0 && visibles.length === 0 && (
          <p className={styles.noticeText}>Aucune poche ne correspond à ces filtres.</p>
        )}


        {poches.length > 0 && (
          <div className={styles.table}>
            <div className={`${styles.row} ${styles.head}`}>
              {/* <span>Poche</span> */}
              <span>Poche / Donneur</span>
              <span>Groupe</span>
              <span>Date</span>
              <span>Lieu</span>
              <span>Action</span>
            </div>

            {visibles.map((p) => (
              <div key={p.pocheId} className={styles.row}>
                {/* <span className={styles.id}>{p.id}</span> */}
                                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span className={styles.id}>{p.id}</span>
                  <span className={styles.cell}>{p.donneur}</span>
                </span>

                
                <span>
                  <BloodTag group={p.group} />
                </span>
                <span className={styles.cell}>{p.date}</span>
                <span className={styles.cell}>{p.place}</span>
                <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {p.statut === 'enregistre' ? (
                    <button className={styles.action} onClick={() => demarrer(p)}>
                      Démarrer l'analyse
                    </button>
                  ) : (
                    <button className={styles.action} onClick={() => setSelected(p)}>
                      Saisir le résultat
                    </button>
                  )}
                  <button className={styles.action} onClick={() => setGroupSel(p)}>
                    Corriger le groupe
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <AnalysisModal
          poche={selected}
          onClose={() => setSelected(null)}
          onSave={handleSave}
        />
      )}

      {groupSel && (
        <GroupModal
          poche={groupSel}
          onClose={() => setGroupSel(null)}
          onSave={handleGroup}
        />
      )}
    </>
  )
}