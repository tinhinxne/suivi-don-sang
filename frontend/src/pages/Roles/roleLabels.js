// Les 3 rôles d'origine gardent leur nom d'affichage ; les rôles créés
// depuis la page « Rôles et permissions » s'affichent en majuscules.
const DISPLAY = {
  administrateur: 'ADMIN',
  medecin: 'MEDECIN',
  agent_centre: 'AGENT_CENTRE',
}

export const roleDisplay = (code) => DISPLAY[code] || code.toUpperCase()