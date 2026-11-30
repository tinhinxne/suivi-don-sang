export const CENTRE = 'Centre de transfusion de Béjaïa'

// Comparaison sans majuscules, accents ni espaces en trop
export const normPlace = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

// Suggestions : le centre, les lieux déjà utilisés, puis les hôpitaux (sans doublons)
export function buildPlaces(dons, hopitaux) {
  const unique = new Map()
  for (const nom of [CENTRE, ...dons.map((d) => d.lieu), ...hopitaux.map((h) => h.nom)]) {
    const cle = normPlace(nom)
    if (cle && !unique.has(cle)) unique.set(cle, nom.trim())
  }
  return [...unique.values()]
}
