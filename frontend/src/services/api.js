const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

export const getToken = () =>
  localStorage.getItem('token') || sessionStorage.getItem('token')

export function getUser() {
  const texte = localStorage.getItem('user') || sessionStorage.getItem('user')
  try { return texte ? JSON.parse(texte) : null } catch { return null }
}

export function clearSession() {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
  sessionStorage.removeItem('token')
  sessionStorage.removeItem('user')
}

const PAGE_PARAMETRES = {
  administrateur: '/parametres',
  agent_centre: '/agent/parametres',
  medecin: '/medecin/parametres',
}


export async function api(chemin, options = {}) {
  const token = getToken()
  const res = await fetch(`${API_URL}${chemin}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })

  if (res.status === 401) {
    clearSession()
    window.location.href = '/'
    throw new Error('Session expirée')
  }

  const data = await res.json().catch(() => null)
 if (res.status === 403 && data?.code === 'PASSWORD_CHANGE_REQUIRED') {
    const u = getUser()
    const page = PAGE_PARAMETRES[u?.role] || '/'
    if (u) saveUser({ ...u, must_change_password: true })
    if (window.location.pathname !== page) window.location.href = page
    // pas d'erreur : la page reste vide pendant la redirection
    return new Promise(() => {})
  }
  
  if (!res.ok) throw new Error(data?.error || data?.errors?.[0]?.msg || 'Erreur serveur')
  return data
}
export function saveUser(user) {
  const store = localStorage.getItem('user') ? localStorage : sessionStorage
  store.setItem('user', JSON.stringify(user))
}