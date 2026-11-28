import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import PageHeader from '../../components/layout/PageHeader'
import layout from '../../components/layout/Layout.module.css'
import styles from '../../components/ui/DataPanel.module.css'
import CreateRoleModal from './CreateRoleModal'
import { roleDisplay } from './roleLabels'
import { api } from '../../services/api'

export default function RolesPage() {
  const [roles, setRoles] = useState([])
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')

  const load = () =>
    api('/roles')
      .then((rows) => {
        setRoles(rows.map((r) => ({ ...r, label: roleDisplay(r.code) })))
        setError('')
      })
      .catch((e) => setError(e.message))

  useEffect(() => {
    load()
  }, [])

  async function handleCreate({ code, actions, full }) {
    try {
      await api('/roles', { method: 'POST', body: { code, actions, full } })
      setOpen(false)
      await load()
    } catch (e) {
      alert(e.message)
    }
  }

  return (
    <>
      <PageHeader title="Rôles et permissions" subtitle="Consultez les accès autorisés" />

      <div className={layout.content}>
        <section className={styles.panel}>
          <div className={styles.head}>
            <div>
              <h2 className={styles.title}>Rôles</h2>
              <p className={styles.sub}>Permissions appliquées dans toute l'application</p>
            </div>
          </div>

          {error && <p className={styles.muted}>{error}</p>}

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Rôle</th>
                  <th>Actions autorisées</th>
                  <th>Accès</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((r) => (
                  <tr key={r.code}>
                    <td className={styles.name}>{r.label}</td>
                    <td className={styles.muted}>{r.actions.join(' · ')}</td>
                    <td>
                      <span className={`${styles.badge} ${r.full ? styles.full : styles.limited}`}>
                        {r.full ? 'Accès complet' : 'Accès limité'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className={styles.footer}>
          <button className={styles.add} onClick={() => setOpen(true)}>
            <Plus size={15} strokeWidth={2.2} />
            Ajouter un rôle
          </button>
        </div>
      </div>

      {open && (
        <CreateRoleModal
          existingCodes={roles.map((r) => r.label)}
          onClose={() => setOpen(false)}
          onCreate={handleCreate}
        />
      )}
    </>
  )
}