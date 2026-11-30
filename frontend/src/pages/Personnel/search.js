// Recherche sans tenir compte des majuscules ni des accents
export const normalize = (text) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export const matches = (query, ...fields) => normalize(fields.join(' ')).includes(normalize(query))
