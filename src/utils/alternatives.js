import { matchesSectorFilter } from "./location"
import { amenitiesOf } from "./amenities"

// A missing amenity means the listing does not mention it.
export function filterGaps(listing, sector, selected, topRated) {
  const equipment = amenitiesOf(listing)
  return {
    removed: selected.filter(option => !equipment.has(option.label)),
    keepSector: matchesSectorFilter(listing, sector),
    keepRating: !topRated || Number(listing.rating) === 5,
  }
}

// A closest listing misses the fewest active criteria. Group equal compromises
// so each suggestion gives the exact number of results after applying it.
export function alternatives(listings, sector, selected, topRated) {
  const groups = new Map()
  let minimum = Infinity
  for (const listing of listings) {
    const { removed, keepSector, keepRating } = filterGaps(listing, sector, selected, topRated)
    const labels = removed.map(option => option.label)
    if (!keepSector) labels.push("secteur")
    if (!keepRating) labels.push("note 5/5")
    if (!labels.length) return []
    if (labels.length > minimum) continue
    if (labels.length < minimum) {
      groups.clear()
      minimum = labels.length
    }

    const label = labels.join(", ")
    if (!groups.has(label)) {
      groups.set(label, {
        label,
        sector: keepSector ? sector : "all",
        topRated: topRated && keepRating,
        amenities: selected.filter(option => !removed.includes(option)),
        count: 0,
      })
    }
    groups.get(label).count++
  }
  return [...groups.values()].sort((a, b) => b.count - a.count)
}
