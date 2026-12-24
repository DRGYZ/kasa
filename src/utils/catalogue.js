import { amenityOptions, matchingAmenities } from "./amenities"
import { areaOptions, matchesSectorFilter, places } from "./location"
import logements from "../data/logements.json"

export const FILTER_DEFS = [
  { id: "all", label: "Tous" },
  { id: "rive-droite", label: "Paris Rive Droite" },
  { id: "rive-gauche", label: "Paris Rive Gauche" },
  { id: "grand-paris", label: "Hors Paris" },
]

export const areas = areaOptions(logements)
const scopes = [...FILTER_DEFS, ...areas, ...places]
export const equipmentByListing = new Map(logements.map(item => [item, matchingAmenities(item)]))

// Keep the five original link IDs. Derive the remaining filters from the
// normalized listing labels so comparison and search use one vocabulary.
const labels = new Set(logements.flatMap(item => [...equipmentByListing.get(item)]))
for (const option of amenityOptions) labels.delete(option.label)
export const moreAmenities = [...labels].sort((a, b) => a.localeCompare(b, "fr")).map(label => ({
  label,
  id: label.toLowerCase().normalize("NFD").replace(/\p{Mark}/gu, "").replace(/\s+/g, "-"),
}))
const allAmenities = [...amenityOptions, ...moreAmenities]

export function surroundingSector(area) {
  if (!areas.some(option => option.id === area) && !places.some(option => option.id === area)) return null
  const local = logements.filter(item => matchesSectorFilter(item, area))
  if (!local.length) return null
  return FILTER_DEFS.find(option => option.id !== "all" && local.every(item => matchesSectorFilter(item, option.id)))
}

// When an exact area is empty, the surrounding sector may be enough.
// Skip it if clearing the location would give exactly the same homes.
export function widerSector(area, matching) {
  const sector = surroundingSector(area)
  if (!sector) return null
  const count = matching.filter(item => matchesSectorFilter(item, sector.id)).length
  return count && count < matching.length ? { ...sector, count } : null
}

export function filterParams(base, sector, amenities, rating) {
  const next = new URLSearchParams(base)
  next.delete("secteur")
  next.delete("note")
  next.delete("equipement")
  if (rating) next.set("note", "5")
  if (sector !== "all") next.set("secteur", sector)
  amenities.forEach(({ id }) => next.append("equipement", id))
  return next
}

export function catalogueResults(params) {
  const activeFilter = scopes.find(({ id }) => id === params.get("secteur"))?.id ?? "all"
  const topRated = params.get("note") === "5" || params.get("secteur") === "top-rated"
  const requested = params.getAll("equipement")
  const selected = allAmenities.filter(({ id }) => requested.includes(id))
  const equipped = logements.filter((item) =>
    selected.every(({ label }) => equipmentByListing.get(item).has(label)),
  )
  const matching = topRated ? equipped.filter((item) => Number(item.rating) === 5) : equipped
  const ratedCount = equipped.filter(item =>
    matchesSectorFilter(item, activeFilter) && (topRated || Number(item.rating) === 5),
  ).length
  const filteredListings = matching.filter((item) => matchesSectorFilter(item, activeFilter))

  // A home can reappear after one toggle only if it misses that criterion alone.
  const countsWithout = new Map(selected.map(option => [option, filteredListings.length]))
  if (selected.length) {
    for (const item of logements) {
      if ((topRated && Number(item.rating) !== 5) || !matchesSectorFilter(item, activeFilter)) continue
      const missing = selected.filter(option => !equipmentByListing.get(item).has(option.label))
      if (missing.length === 1) countsWithout.set(missing[0], countsWithout.get(missing[0]) + 1)
    }
  }

  const sectors = params.getAll("secteur")
  const ratings = params.getAll("note")
  const invalidFilters = sectors.length > 1 || ratings.length > 1 ||
    sectors.some(value => value !== "top-rated" && value !== activeFilter) ||
    ratings.some(value => value !== "5") ||
    requested.length !== selected.length

  const wider = filteredListings.length ? null : widerSector(activeFilter, matching)
  return { activeFilter, wider, topRated, selected, matching, ratedCount, countsWithout, filteredListings, invalidFilters }
}
