import { useMemo, useState } from 'react'
import { Search, UserPlus, ChevronDown, ChevronUp } from 'lucide-react'
import { formatDate } from './formatDate'
import styles from './DonorPicker.module.css'

const MAX_AFFICHES = 50

// minuscules et sans accents : « Aït » et « ait » se trouvent mutuellement
const norm = (s) =>
  String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const naissance = (d) => formatDate(String(d.date_naissance).slice(0, 10))

export default function DonorPicker({ donors, selectedId, onSelect, onCreateNew, loading }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(true)
  const [prevSelected, setPrevSelected] = useState(selectedId)

  // Quand le donneur change depuis l'extérieur (création, doublon, chargement),
  // on referme la liste
  if (selectedId !== prevSelected) {
    setPrevSelected(selectedId)
    if (selectedId) {
      setOpen(false)
      setQuery('')
    }
  }

  const selected = donors.find((d) => String(d.id) === String(selectedId))

  const results = useMemo(() => {
    const mots = norm(query).split(/\s+/).filter(Boolean)
    if (!mots.length) return donors
    return donors.filter((d) => {
      const texte = norm(`${d.nom} ${d.prenom} ${d.telephone || ''} ${d.groupe_sanguin}`)
      return mots.every((m) => texte.includes(m))
    })
  }, [donors, query])

  const shown = results.slice(0, MAX_AFFICHES)

  function choose(id) {
    onSelect(id)
    setOpen(false)
    setQuery('')
  }

  function closeList() {
    setOpen(false)
    setQuery('')
  }

  function onKeyDown(e) {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (results[0]) choose(results[0].id) // Entrée = premier résultat
    } else if (e.key === 'Escape') {
      e.stopPropagation() // ferme la liste, pas la fenêtre
      closeList()
    }
  }

  // ---------- Liste fermée : ligne résumé ----------
  if (!open) {
    return (
      <div className={styles.picker}>
        <div className={styles.top}>
          <button
            type="button"
            className={styles.summary}
            aria-expanded="false"
            onClick={() => setOpen(true)}
          >
            {selected ? (
              <>
                <span className={styles.summaryText}>
                  <span className={styles.name}>{selected.nom} {selected.prenom}</span>
                  <span className={styles.meta}>
                    Né(e) le {naissance(selected)}
                    {selected.telephone ? ` · ${selected.telephone}` : ''}
                  </span>
                </span>
                <span className={styles.group}>{selected.groupe_sanguin}</span>
              </>
            ) : (
              <span className={styles.placeholder}>Choisir un donneur</span>
            )}
            <span className={styles.change}>
              {selected ? 'Changer' : 'Ouvrir'} <ChevronDown size={14} />
            </span>
          </button>
          <button type="button" className={styles.newBtn} onClick={() => onCreateNew('')}>
            <UserPlus size={14} /> Nouveau
          </button>
        </div>
      </div>
    )
  }

  // ---------- Liste ouverte ----------
  return (
    <div className={styles.picker}>
      <div className={styles.top}>
        <div className={styles.searchWrap}>
          <Search size={14} className={styles.searchIcon} />
          <input
            type="search"
            className={styles.search}
            placeholder="Nom, prénom, téléphone ou groupe…"
            aria-label="Rechercher un donneur"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            autoFocus
          />
        </div>
        <button
          type="button"
          className={styles.closeBtn}
          onClick={closeList}
          aria-label="Fermer la liste"
          title="Fermer la liste"
        >
          <ChevronUp size={14} />
        </button>
        <button type="button" className={styles.newBtn} onClick={() => onCreateNew('')}>
          <UserPlus size={14} /> Nouveau
        </button>
      </div>

      <ul className={styles.list}>
        {loading && <li className={styles.state}>Chargement des donneurs…</li>}

        {!loading && !shown.length && (
          <li className={styles.state}>
            {donors.length ? 'Aucun donneur trouvé.' : 'Aucun donneur enregistré.'}
            <br />
            <button
              type="button"
              className={styles.createLink}
              onClick={() => onCreateNew(query.trim())}
            >
              {query.trim() ? `Créer « ${query.trim()} »` : 'Créer un donneur'}
            </button>
          </li>
        )}

        {shown.map((d) => {
          const isSelected = String(d.id) === String(selectedId)
          return (
            <li key={d.id}>
              <button
                type="button"
                className={`${styles.item} ${isSelected ? styles.itemSelected : ''}`}
                aria-pressed={isSelected}
                onClick={() => choose(d.id)}
              >
                <span>
                  <span className={styles.name}>{d.nom} {d.prenom}</span>
                  <span className={styles.meta}>
                    Né(e) le {naissance(d)}
                    {d.telephone ? ` · ${d.telephone}` : ''}
                  </span>
                </span>
                <span className={styles.group}>{d.groupe_sanguin}</span>
              </button>
            </li>
          )
        })}
      </ul>

      {!loading && donors.length > 0 && (
        <p className={styles.count}>
          {results.length} donneur{results.length > 1 ? 's' : ''}
          {results.length > MAX_AFFICHES &&
            ` · les ${MAX_AFFICHES} premiers sont affichés, affinez la recherche`}
        </p>
      )}
    </div>
  )
}