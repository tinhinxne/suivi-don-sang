const pad = (n) => String(n).padStart(2, '0')

// Date LOCALE au format YYYY-MM-DD (toISOString() donne la date UTC : entre 0h et 1h
// en Algérie, elle serait celle de la veille)
export function isoLocal(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function addDays(n) {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return isoLocal(d)
}

export function ilYa(ans) {
  const d = new Date()
  d.setFullYear(d.getFullYear() - ans)
  return isoLocal(d)
}

export const MAX_JOURS_PASSE = 30
export const DELAI_ENTRE_DONS = 56 // 8 semaines
export const AGE_MIN = 18
export const AGE_MAX = 100

// Format AAAA-MM-JJ et jour réel du calendrier (refuse 2026-02-31)
function dateReelle(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false
  const [y, m, d] = value.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

// Date du don : d'il y a 30 jours à aujourd'hui. Renvoie '' si valide.
export function validerDateDon(value) {
  if (!value) return 'Choisissez la date du don.'
  if (!dateReelle(value)) return 'Date invalide.'
  if (value > isoLocal()) return 'La date ne peut pas être dans le futur.'
  if (value < addDays(-MAX_JOURS_PASSE))
    return `La date ne peut pas remonter à plus de ${MAX_JOURS_PASSE} jours.`
  return ''
}

// Premier jour (AAAA-MM-JJ) où un nouveau don est autorisé après « dernierDon »
export function prochainDonPossible(dernierDon) {
  const [y, m, d] = String(dernierDon).slice(0, 10).split('-').map(Number)
  return isoLocal(new Date(y, m - 1, d + DELAI_ENTRE_DONS))
}

// Date de naissance d'un donneur : entre 18 et 100 ans. Renvoie '' si valide.
export function validerDateNaissance(value) {
  if (!value) return 'Saisissez la date de naissance.'
  if (!dateReelle(value)) return 'Date invalide.'
  if (value > isoLocal()) return 'Date dans le futur.'
  if (value > ilYa(AGE_MIN)) return `Le donneur doit avoir ${AGE_MIN} ans minimum.`
  if (value < ilYa(AGE_MAX)) return 'Date de naissance non plausible.'
  return ''
}