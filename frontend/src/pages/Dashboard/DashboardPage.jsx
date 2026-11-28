import { useEffect, useState } from 'react'
import { Users, Check, Clock, Activity } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import StatCard from './StatCard'
import RolesCard from './RolesCard'
import ActivityCard from './ActivityCard'
import { api } from '../../services/api'
import styles from './Dashboard.module.css'

const ROLE_LABELS = {
  administrateur: 'Administrateurs',
  medecin: 'Médecins',
  agent_centre: 'Agents du centre',
}

const parseDate = (d) => new Date(d.replace(' ', 'T'))

const formatTime = (d) =>
  parseDate(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

const formatDateTime = (d) =>
  parseDate(d).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

export default function DashboardPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/stats/admin')
      .then(setData)
      .catch((e) => setError(e.message))
  }, [])

  if (error) {
    return (
      <>
        <PageHeader title="Tableau de bord" subtitle="Vue synthétique de votre espace" />
        <div className={styles.content}>{error}</div>
      </>
    )
  }

  if (!data) {
    return (
      <>
        <PageHeader title="Tableau de bord" subtitle="Vue synthétique de votre espace" />
        <div className={styles.content}>Chargement…</div>
      </>
    )
  }

  const stats = {
    total: data.total,
    active: data.actifs,
    disabled: data.inactifs,
    loginsToday: data.connexions_aujourdhui,
    lastLogin: data.derniere_connexion ? formatTime(data.derniere_connexion) : '—',
  }
  const roles = data.par_role.map((r) => ({
    label: ROLE_LABELS[r.role] || r.role,
    count: r.nb,
  }))
  const activity = data.dernieres_connexions.map((c) => ({
    icon: 'check',
    tone: 'blue',
    title: `Connexion de ${c.nom}`,
    time: formatDateTime(c.derniere_connexion),
  }))
  const activePct = stats.total ? Math.round((stats.active / stats.total) * 100) : 0

  return (
    <>
      <PageHeader title="Tableau de bord" subtitle="Vue synthétique de votre espace" />

      <div className={styles.content}>
        <div className={styles.stats}>
          <StatCard featured title="Total des comptes" icon={Users} tone="glass" value={stats.total}>
            <div className={styles.foot}>Tous rôles confondus</div>
          </StatCard>

          <StatCard title="Comptes actifs" icon={Check} tone="green" value={stats.active}>
            <div className={styles.bar}><span style={{ width: `${activePct}%` }} /></div>
            <div className={styles.foot}>
              <span className={`${styles.badge} ${styles.badgeGreen}`}>{activePct} %</span>
              du total
            </div>
          </StatCard>

          <StatCard title="Comptes désactivés" icon={Clock} tone="orange" value={stats.disabled}>
            <div className={styles.foot}>
              <span className={`${styles.badge} ${styles.badgeOrange}`}>À examiner</span>
            </div>
          </StatCard>

          <StatCard title="Connexions aujourd'hui" icon={Activity} tone="blue" value={stats.loginsToday}>
            <div className={styles.foot}>
              <span className={styles.spark} aria-hidden="true">
                <span style={{ height: 6 }} />
                <span style={{ height: 8 }} />
                <span style={{ height: 11 }} />
                <span style={{ height: 16 }} />
              </span>
              Dernière à {stats.lastLogin}
            </div>
          </StatCard>
        </div>

        <div className={styles.grid2}>
          <RolesCard roles={roles} />
          <ActivityCard items={activity} />
        </div>
      </div>
    </>
  )
}