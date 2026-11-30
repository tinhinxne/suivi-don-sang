import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import layout from '../../components/layout/Layout.module.css'
import styles from '../../components/ui/DataPanel.module.css'
import filtersStyles from './Personnel.module.css'
import CreateAccountModal from './CreateAccountModal'
import { matches } from './search'
import { api } from '../../services/api'
import { roleDisplay } from '../Roles/roleLabels'

const ROLE_LABELS = {
  medecin: 'Médecin',
  agent_centre: 'Agent du centre',
}

function initials(name) {
  return name
    .split(' ')
    .filter((w) => w && !/^dr\.?$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}

const NO_FILTER = { query: '', role: '', status: '', hospitalId: '' }

const toPerson = (u) => ({
  hospitalId: u.hopital_id,
  id: u.id,
  name: u.nom,
  email: u.email,
  role: u.role,
  active: u.statut === 'actif',
  lastLogin: u.derniere_connexion || 'Jamais connecté',
})

export default function PersonnelPage() {
  const [people, setPeople] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // null : fermé ; {} : création ; { account } : modification
  const [modal, setModal] = useState(null)
  const [hospitals, setHospitals] = useState([])
  const [filters, setFilters] = useState(NO_FILTER)
  const [refresh, setRefresh] = useState(0)
  const [roles, setRoles] = useState([])

  useEffect(() => {
    api('/auth/utilisateurs')
      .then((rows) => {
        setPeople(rows.filter((u) => u.role !== 'administrateur').map(toPerson))
        setError('')
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [refresh])

  useEffect(() => {
    api('/roles')
      .then((rows) =>
        setRoles(
          rows
            .filter((r) => r.code !== 'administrateur')
            .map((r) => ({ value: r.code, label: roleDisplay(r.code) }))
        )
      )
      .catch(() => {})
  }, [])

  // Rechargés à la fermeture de la fenêtre : un hôpital a pu y être ajouté
  useEffect(() => {
    api('/hopitaux')
      .then(setHospitals)
      .catch(() => {})
  }, [modal])

  const hospitalName = (id) => hospitals.find((h) => h.id === id)?.nom || ''

  const shown = people.filter(
    (p) =>
      matches(filters.query, p.name, p.email, hospitalName(p.hospitalId)) &&
      (!filters.role || p.role === filters.role) &&
      (!filters.status || String(p.active) === filters.status) &&
      (!filters.hospitalId || String(p.hospitalId) === filters.hospitalId)
  )
  const filtered = Object.values(filters).some(Boolean)

  // Rôles proposés dans le filtre : ceux qui existent ou qui sont utilisés
  const filterRoles = [...new Set([...roles.map((r) => r.value), ...people.map((p) => p.role)])]

  function setFilter(field) {
    return (e) => setFilters((f) => ({ ...f, [field]: e.target.value }))
  }

  async function handleSave({ name, email, password, role, hospitalId }) {
    const body = { nom: name, email, role, hopital_id: hospitalId }
    const id = modal.account?.id
    try {
      if (id) await api(`/auth/utilisateurs/${id}`, { method: 'PATCH', body })
      else await api('/auth/utilisateurs', { method: 'POST', body: { ...body, password } })
      setModal(null)
      setRefresh((n) => n + 1)
    } catch (e) {
      alert(e.message)
    }
  }

  async function changeStatus(id, statut) {
    try {
      await api(`/auth/utilisateurs/${id}/statut`, { method: 'PATCH', body: { statut } })
      setRefresh((n) => n + 1)
    } catch (e) {
      alert(e.message)
    }
  }

  return (
    <>
      <PageHeader title="Personnel" subtitle="Gérez les comptes du personnel" />

      <div className={layout.content}>
        <section className={styles.panel}>
          <div className={styles.head}>
            <div>
              <h2 className={styles.title}>Personnel</h2>
              <p className={styles.sub}>Médecins et agents du centre</p>
            </div>
            <button className={styles.add} onClick={() => setModal({})}>
              <Plus size={15} strokeWidth={2.2} />
              Ajouter un compte
            </button>
          </div>

          {loading && <p className={styles.muted}>Chargement…</p>}
          {error && <p className={styles.muted}>{error}</p>}

          <div className={filtersStyles.filters}>
            <input
              type="search"
              aria-label="Rechercher"
              placeholder="Rechercher un nom, un e-mail ou un hôpital"
              value={filters.query}
              onChange={setFilter('query')}
            />
            <select aria-label="Filtrer par rôle" value={filters.role} onChange={setFilter('role')}>
              <option value="">Tous les rôles</option>
              {filterRoles.map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r] || roleDisplay(r)}</option>
              ))}
            </select>
            <select aria-label="Filtrer par statut" value={filters.status} onChange={setFilter('status')}>
              <option value="">Tous les statuts</option>
              <option value="true">Actif</option>
              <option value="false">Désactivé</option>
            </select>
            <select aria-label="Filtrer par hôpital" value={filters.hospitalId} onChange={setFilter('hospitalId')}>
              <option value="">Tous les hôpitaux</option>
              {hospitals.map((h) => (
                <option key={h.id} value={h.id}>{h.nom}</option>
              ))}
            </select>
          </div>

          <div className={filtersStyles.count}>
            <span>{shown.length} sur {people.length} compte(s)</span>
            {filtered && (
              <button className={styles.action} onClick={() => setFilters(NO_FILTER)}>
                Réinitialiser les filtres
              </button>
            )}
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Rôle</th>
                  <th>Hôpital</th>
                  <th>Statut</th>
                  <th>Dernière connexion</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className={styles.person}>
                        <span className={styles.avatar}>{initials(p.name)}</span>
                        <div>
                          <div className={styles.name}>{p.name}</div>
                          <div className={styles.email}>{p.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className={styles.muted}>{ROLE_LABELS[p.role] || roleDisplay(p.role)}</td>
                    <td className={styles.muted}>{hospitalName(p.hospitalId) || '—'}</td>
                    <td>
                      <span className={`${styles.badge} ${p.active ? styles.on : styles.off}`}>
                        {p.active ? 'Actif' : 'Désactivé'}
                      </span>
                    </td>
                    <td className={styles.muted}>{p.lastLogin}</td>
                    <td>
                      <div className={filtersStyles.actions}>
                        <button className={styles.action} onClick={() => setModal({ account: p })}>
                          Modifier
                        </button>
                        <button
                          className={styles.action}
                          onClick={() => changeStatus(p.id, p.active ? 'inactif' : 'actif')}
                        >
                          {p.active ? 'Désactiver' : 'Réactiver'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!loading && !error && !shown.length && (
            <p className={filtersStyles.count}>Aucun compte ne correspond.</p>
          )}
        </section>
      </div>

      {modal && (
        <CreateAccountModal
          roles={roles}
          account={modal.account}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}
    </>
  )
}