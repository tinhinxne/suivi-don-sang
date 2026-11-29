import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FlaskConical, Droplets, Calendar, ArrowRight } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import StatCard from '../../components/ui/StatCard'
import { api } from '../../services/api'
import styles from './AgentDashboard.module.css'

// Stock cible par groupe : sert d'échelle aux barres
const CIBLE = 20
export default function AgentDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/stats/agent')
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])

  const header = (
    <PageHeader title="Tableau de bord" subtitle="Vue synthétique de votre espace" />
  )

  if (error) return <>{header}<div className={styles.content}>{error}</div></>
  if (!data) return <>{header}<div className={styles.content}>Chargement…</div></>

  const stats = [
    {
      icon: FlaskConical,
      tone: 'amber',
      label: "En attente d'analyse",
      value: data.en_attente_analyse,
    },
    {
      icon: Droplets,
      tone: 'green',
      label: 'Poches disponibles',
      value: data.poches_disponibles,
    },
    {
      icon: Calendar,
      tone: 'rose',
      label: 'Demandes en attente',
      value: data.demandes_en_attente,
    },
  ]

    const stocks = data.stock_par_groupe.map((s) => ({ group: s.groupe_sanguin, count: s.nb }))
  // Échelle fixe : 1 poche ne remplit pas toute la barre, 0 poche = barre vide
  const echelle = Math.max(...stocks.map((s) => s.count), CIBLE)

  return (
    <>
      {header}

      <div className={styles.content}>
        <div className={styles.stats}>
          {stats.map((s) => (
            <StatCard key={s.label} {...s} hint="Données du centre" />
          ))}
        </div>

        <section className={styles.stock}>
          <div className={styles.stockHead}>
            <h2 className={styles.stockTitle}>Stocks par groupe</h2>
            {/* <p className={styles.stockSub}>Poches actuellement disponibles</p> */}
                        <p className={styles.stockSub}>
              Poches actuellement disponibles · échelle : {CIBLE} poches
            </p>
          </div>

          <ul className={styles.list}>
            {stocks.map(({ group, count }) => (
              <li key={group} className={styles.row}>
                <span className={styles.tag}>{group}</span>
                <div className={styles.track}>
                  <div
                    className={styles.fill}
                    // style={{ width: `${Math.max((count / max) * 100, 3)}%` }}
                      style={{ width: count === 0 ? '0%' : `${Math.max((count / echelle) * 100, 3)}%` }}
                  />
                </div>
                <span className={styles.count}>{count}</span>
              </li>
            ))}
          </ul>

          <Link to="/agent/stock" className={styles.more}>
            Voir le stock <ArrowRight size={13} />
          </Link>
        </section>
      </div>
    </>
  )
}