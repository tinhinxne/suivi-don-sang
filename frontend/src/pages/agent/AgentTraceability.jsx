import { useState } from 'react'
import { Search, Check, X, Copy, ShieldCheck, ShieldAlert } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import Button from '../../components/ui/Button'
import { api } from '../../services/api'
import styles from './AgentTraceability.module.css'

const pad = (n) => String(n).padStart(4, '0')

const STATUT_LABEL = {
  enregistre: 'Enregistrée',
  en_analyse: 'En analyse',
  valide: 'Validée',
  rejete: 'Rejetée',
  stocke: 'Disponible',
  reserve: 'Réservée',
  distribue: 'Distribuée',
}

// Une étape de l'historique, selon le statut atteint
const ETAPE_LABEL = {
  enregistre: 'Collecte',
  en_analyse: 'Analyse démarrée',
  valide: "Résultat d'analyse : conforme",
  rejete: "Résultat d'analyse : non conforme",
  stocke: 'Entrée en stock',
  reserve: 'Réservée pour une demande',
  distribue: 'Distribution',
}

// 0x71b4e9...8f2c
const shortHash = (h) => (h ? `${h.slice(0, 8)}...${h.slice(-4)}` : '—')
const shortAddr = (a) => `${a.slice(0, 6)}...${a.slice(-4)}`
const dateHeure = (sec) =>
  new Date(sec * 1000).toLocaleString('fr-FR', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })

function versRecord(r) {
  const etapes = (r.blockchain.etapes || []).map((e) => ({
    date: e.date,
    type: ETAPE_LABEL[e.statut],
    rejected: e.statut === 'rejete',
    agent: e.agent || 'Agent du centre',
    detail: e.detail,
    address: shortAddr(e.acteur),
    hash: e.hash,
    block: e.bloc,
    
  }))

  const corrections = (r.blockchain.corrections || []).map((c) => ({
    date: c.date,
    type: `Groupe sanguin corrigé : ${c.ancien} → ${c.nouveau}`,
    rejected: false,
    agent: 'Agent du centre',
    detail: `Motif : ${c.motif}`,
    address: shortAddr(c.acteur),
    hash: c.hash,
    block: c.bloc,
  }))

  return {
    id: `POCHE-${String(r.date_collecte).slice(0, 4)}-${pad(r.id_poche)}`,
    group: r.groupe_sanguin,


    chainId: r.chain_id,


    statut: r.statut_base,


        nbCorrections: corrections.length,

        
    events: [...etapes, ...corrections]
      .sort((a, b) => a.date - b.date)
      .map((ev) => ({ ...ev, date: dateHeure(ev.date) })),
    warnings: r.avertissements,
  }
}

export default function AgentTraceability() {
  const [query, setQuery] = useState('')
  const [record, setRecord] = useState(null)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [integrity, setIntegrity] = useState(null) // null | 'ok' | 'broken'
  const [copied, setCopied] = useState(null)
  const [showTech, setShowTech] = useState(false)



    const [fGroupe, setFGroupe] = useState('')
  const [fEtat, setFEtat] = useState('')
  const [fDate, setFDate] = useState('')
  const [resultats, setResultats] = useState(null) // null = pas encore filtré

  const filtrer = async () => {
    setError('')
    try {
      const params = []
      if (fEtat) params.push(`statut=${fEtat}`)
      if (fGroupe) params.push(`groupe=${encodeURIComponent(fGroupe)}`)
      const rows = await api(`/poches${params.length ? '?' + params.join('&') : ''}`)
      setResultats(
        rows.filter(
          (r) =>
            r.chain_id && // seules les poches enregistrées sur la blockchain sont vérifiables
            (!fDate || String(r.date_collecte).slice(0, 10) === fDate)
        )
      )
    } catch (err) {
      setError(err.message)
    }
  }

    const chargerPoche = async (num) => {
    setRecord(null)
    setNotFound(false)
    setError('')
    setIntegrity(null)
    setLoading(true)
    try {
      setRecord(versRecord(await api(`/poches/${num}/blockchain`)))
    } catch (err) {
      if (err.message === 'Poche introuvable') setNotFound(true)
      else setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = (e) => {
    e.preventDefault()
    // « POCHE-2026-0055 » ou simplement « 55 » -> 55
    const num = Number(query.trim().split('-').pop())
    if (!Number.isInteger(num) || num < 1) {
      setRecord(null)
      setError('')
      setIntegrity(null)
      setNotFound(true)
      return
    }
    chargerPoche(num)
  }

  // La comparaison base / blockchain est faite par le backend
  const handleVerify = () => {
    setIntegrity(record.warnings.length ? 'broken' : 'ok')
  }

  const handleCopy = async (hash) => {
    try {
      await navigator.clipboard.writeText(hash)
      setCopied(hash)
      setTimeout(() => setCopied(null), 1500)
    } catch {
      // Presse-papiers indisponible : on ignore
    }
  }

  return (
    <>
      <PageHeader
        title="Traçabilité blockchain"
        subtitle="Historique vérifiable d'une poche"
      />

      <div className={styles.content}>
              
        {/* Recherche */}
        <section className={styles.searchCard}>
          <div>
            <div className={styles.eyebrow}>Registre blockchain</div>
            <h2 className={styles.searchTitle}>Rechercher une poche</h2>
            <p className={styles.searchSub}>Historique vérifiable des opérations.</p>
          </div>

          <form className={styles.search} onSubmit={handleSearch}>
            <Search size={14} className={styles.searchIcon} />
            <input
              className={styles.searchInput}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
                           placeholder="N° de poche (ex. 60 ou POCHE-2026-0060)"
              aria-label="Référence de la poche"
            />
            <Button type="submit" className={styles.searchBtn}>
              Rechercher
            </Button>
          </form>
        </section>

          <section className={styles.filterCard}>
          <div className={styles.eyebrow}>Ou filtrer les poches</div>

          <div className={styles.filters}>
            <select
              className={styles.filterField}
              value={fGroupe}
              onChange={(e) => setFGroupe(e.target.value)}
              aria-label="Groupe sanguin"
            >
              <option value="">Tous les groupes</option>
              {['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'].map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>

            <select
              className={styles.filterField}
              value={fEtat}
              onChange={(e) => setFEtat(e.target.value)}
              aria-label="État"
            >
              <option value="">Tous les états</option>
              {Object.entries(STATUT_LABEL).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>

            <input
              className={styles.filterField}
              type="date"
              value={fDate}
              onChange={(e) => setFDate(e.target.value)}
              aria-label="Date de collecte"
            />

            <button type="button" className={styles.filterBtn} onClick={filtrer}>
              Filtrer
            </button>
          </div>

          {resultats && resultats.length === 0 && (
            <p className={styles.recordSub}>Aucune poche ne correspond.</p>
          )}

          {resultats && resultats.length > 0 && (
            <div className={styles.resultList}>
              {resultats.slice(0, 10).map((r) => (
                <button
                  key={r.id_poche}
                  type="button"
                  className={styles.resultItem}
                  onClick={() => { setQuery(String(r.id_poche)); chargerPoche(r.id_poche) }}
                >
                  POCHE-{String(r.date_collecte).slice(0, 4)}-{pad(r.id_poche)} · {r.groupe_sanguin} · {STATUT_LABEL[r.statut]} · {new Date(r.date_collecte).toLocaleDateString('fr-FR')}
                </button>
              ))}
            </div>
          )}

          {resultats && resultats.length > 10 && (
            <p className={styles.recordSub}>
              10 premières poches affichées sur {resultats.length} : affine les filtres.
            </p>
          )}
        </section>




        {loading && <div className={styles.notFound}>Recherche en cours…</div>}
        {error && <div className={styles.notFound}>{error}</div>}
        {notFound && (
          <div className={styles.notFound}>
            Aucune poche trouvée pour « {query.trim()} ».
          </div>
        )}

        {record && record.warnings.length > 0 && (
          <div className={styles.notFound}>
            {record.warnings.map((w) => (
              <div key={w}>⚠ {w}</div>
            ))}
          </div>
        )}

        {record && (
          <div className={styles.grid}>
            {/* Historique */}
            <section className={styles.card}>
              <div className={styles.recordHead}>
                <div>
                  <h2 className={styles.recordId}>{record.id}</h2>
                  <p className={styles.recordSub}>
                    Groupe {record.group} · {STATUT_LABEL[record.statut]}
                  </p>

                  
                {showTech && record.chainId && (
                    <p className={styles.recordSub}>
                      N° sur la blockchain : {record.chainId}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className={styles.techToggle}
                  onClick={() => setShowTech((v) => !v)}
                  aria-pressed={showTech}
                >
                  {showTech ? 'Masquer les détails techniques' : 'Détails techniques'}
                </button>
              </div>

              {record.events.length === 0 && (
                <p className={styles.recordSub}>
                  Aucun historique disponible sur la blockchain pour cette poche.
                </p>
              )}

              <ol className={styles.timeline}>
                {record.events.map((ev, i) => (
                  <li key={`${i}-${ev.hash}`} className={styles.step}>
                  
                    <span className={`${styles.dot} ${ev.rejected ? styles.dotBroken : ''}`}>
                      {ev.rejected ? (
                        <X size={13} strokeWidth={2.4} />
                      ) : (
                        <Check size={13} strokeWidth={2.4} />
                      )}
                    </span>
                    
                    <div className={styles.stepBody}>
                     <div className={styles.stepTitle}>{ev.type}</div>
                      <div className={styles.stepMeta}>
                        {ev.agent} · {ev.date}
                      </div>
                      {ev.detail && <div className={styles.stepMeta}>{ev.detail}</div>}

                      {showTech && (
                        <>
                          <div className={styles.hashRow}>
                            <span className={styles.stepMeta}>Compte blockchain :</span>
                            <code className={styles.hash}>{ev.address}</code>
                          </div>
                          {ev.hash && (
                            <div className={styles.hashRow}>
                              <span className={styles.stepMeta}>Transaction :</span>
                              <code className={styles.hash}>{shortHash(ev.hash)}</code>
                              <button
                                type="button"
                                className={styles.copy}
                                onClick={() => handleCopy(ev.hash)}
                                aria-label="Copier l'empreinte"
                              >
                                {copied === ev.hash ? <Check size={12} /> : <Copy size={12} />}
                              </button>
                            </div>
                          )}
                          {ev.block !== null && (
                            <div className={styles.hashRow}>
                              <span className={styles.stepMeta}>Bloc n° {ev.block}</span>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {/* Intégrité */}
            <aside className={`${styles.card} ${styles.integrity}`}>
              <div
                className={`${styles.shield} ${
                  integrity === 'broken' ? styles.shieldBroken : ''
                }`}
              >
                {integrity === 'broken' ? (
                  <ShieldAlert size={22} strokeWidth={1.6} />
                ) : (
                  <ShieldCheck size={22} strokeWidth={1.6} />
                )}
              </div>

              <h3 className={styles.integrityTitle}>Intégrité du registre</h3>
              <p className={styles.integritySub}>
                Compare la base de données avec la blockchain pour détecter toute modification.
              </p>

              <button type="button" className={styles.verify} onClick={handleVerify}>
                Vérifier l'intégrité
              </button>


                   {integrity === 'ok' && (
                <p className={`${styles.result} ${styles.resultOk}`}>
                  La base et la blockchain concordent.
                  {record.nbCorrections > 0 &&
                    ` Le groupe sanguin a fait l'objet de ${record.nbCorrections} correction(s) autorisée(s), visible(s) dans l'historique.`}
                </p>
              )}



              
              {integrity === 'broken' && (
                <p className={`${styles.result} ${styles.resultBroken}`}>
                  Incohérence détectée : voir l'avertissement au-dessus de l'historique.
                </p>
              )}

              <div className={styles.note}>
                <ShieldCheck size={12} className={styles.noteIcon} />
                <p>
                  Les informations personnelles et les résultats médicaux détaillés
                  restent dans la base de données et ne sont pas enregistrés sur la
                  blockchain.
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </>
  )
}