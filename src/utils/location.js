export const RIVE_DROITE = new Set([
  "Paris 3e",
  "Paris 10e",
  "Paris 11e",
  "Paris 17e",
  "Paris 18e",
  "Paris 20e",
])

export const RIVE_GAUCHE = new Set([
  "Paris 6e",
  "Paris 13e",
  "Paris 14e",
])

export function parseLocation(location = "") {
  const separatorIndex = location.lastIndexOf(" - ")
  if (separatorIndex === -1) {
    return { label: location, area: null }
  }
  const region = location.slice(0, separatorIndex)
  const area = location.slice(separatorIndex + 3)
  return {
    label: region === "Ile de France" ? "Île-de-France" : region,
    area: area === "Ecouen" ? "Écouen" : area,
  }
}

export function areaOptions(listings) {
  const areas = new Set(listings.map(item => parseLocation(item.location).area).filter(Boolean))
  return [...areas]
    .sort((a, b) => a.localeCompare(b, "fr", { numeric: true }))
    .map(label => ({ id: areaId(label), label }))
}

function areaId(area) {
  return area.toLowerCase().normalize("NFD").replace(/\p{Mark}/gu, "").replaceAll(" ", "-")
}

// These tags name places, but do not establish an address or distance.
// Keep them separate from administrative areas and generic tags like "Parc".
export const places = [
  "Batignolles", "Buttes-Chaumont", "Canal Saint-Martin", "Goncourt", "Laumière",
  "Marais", "Montmartre", "Montparnasse", "Musée d’Écouen", "Parmentier",
  "Père-Lachaise", "République", "Tour Eiffel",
].map(label => ({ id: "lieu-" + areaId(label).replaceAll("’", "-"), label }))

const placeLabels = new Map(places.map(({ id, label }) => [id, label]))

export function matchesSectorFilter(item, filterId) {
  if (placeLabels.has(filterId)) return item.tags.includes(placeLabels.get(filterId))
  const { area } = parseLocation(item.location)
  if (filterId === "rive-droite") return RIVE_DROITE.has(area)
  if (filterId === "rive-gauche") return RIVE_GAUCHE.has(area)
  if (filterId === "grand-paris") {
    // Keep existing links, but never classify a new Paris district as outside Paris.
    return Boolean(area) && !/^Paris(?:\s|$)/i.test(area)
  }
  return filterId === "all" || Boolean(area && areaId(area) === filterId)
}
