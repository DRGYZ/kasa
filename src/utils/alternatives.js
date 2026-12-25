import { matchesSectorFilter } from "./location"
import { matchingAmenities } from "./amenities"
import { surroundingSector } from "./catalogue"

// A missing amenity means the listing does not mention it.
export function filterGaps(listing, sector, selected, topRated) {
  const equipment = matchingAmenities(listing)
  return {
    removed: selected.filter(option => !equipment.has(option.label)),
    keepSector: matchesSectorFilter(listing, sector),
    keepRating: !topRated || Number(listing.rating) === 5,
  }
}

// A shortlist needs every selected home to qualify. Keep exactly the
// criteria that all of them satisfy, including the rating and location.
export function includeSelection(listings, sector, selected, topRated) {
  const region = surroundingSector(sector)
  const wider = region && listings.every(item => matchesSectorFilter(item, region.id))
  return relaxFilters(listings, sector, selected, topRated, wider ? region : null)
}

// Search suggestions count all matches after dropping a criterion. Only a
// fixed shortlist can narrow that change to the original area's parent.
function relaxFilters(listings, sector, selected, topRated, region = null) {
  const gaps = listings.map(item => filterGaps(item, sector, selected, topRated))
  const removed = new Set(gaps.flatMap(gap => gap.removed))
  const keepSector = gaps.every(gap => gap.keepSector)
  const keepRating = gaps.every(gap => gap.keepRating)
  const labels = [...removed].map(option => option.label)
  if (!keepSector && !region) labels.push("secteur")
  if (!keepRating) labels.push("note 5/5")
  if (!labels.length && keepSector) return null
  const wider = !keepSector && region
  return {
    cost: labels.length + (wider ? 1 : 0),
    label: labels.join(", "),
    widerLabel: wider ? region.label : null,
    sector: keepSector ? sector : region?.id ?? "all",
    amenities: selected.filter(option => !removed.has(option)),
    topRated: topRated && keepRating,
  }
}

// A closest listing misses the fewest active criteria. Group equal compromises
// so each suggestion gives the exact number of results after applying it.
export function alternatives(listings, sector, selected, topRated) {
  const groups = new Map()
  let minimum = Infinity
  for (const listing of listings) {
    const change = relaxFilters([listing], sector, selected, topRated)
    if (!change) return []
    if (change.cost > minimum) continue
    if (change.cost < minimum) {
      groups.clear()
      minimum = change.cost
    }

    if (!groups.has(change.label)) groups.set(change.label, { ...change, count: 0 })
    groups.get(change.label).count++
  }
  return [...groups.values()].sort((a, b) => b.count - a.count)
}
