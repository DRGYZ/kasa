import { matchesSectorFilter } from "./location"
import { amenitiesOf } from "./amenities"

// A closest listing misses the fewest active criteria. Group equal compromises
// so each suggestion gives the exact number of results after applying it.
export function alternatives(listings, sector, selected, topRated) {
  const groups = new Map()
  let minimum = Infinity
  for (const listing of listings) {
    const equipment = amenitiesOf(listing)
    const keepSector = matchesSectorFilter(listing, sector)
    const keepRating = !topRated || Number(listing.rating) === 5
    const removed = selected.filter(option => !equipment.has(option.label))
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
