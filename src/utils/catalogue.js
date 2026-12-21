import { amenityOptions, amenitiesOf } from "./amenities"
import { areaOptions, matchesSectorFilter } from "./location"
import logements from "../data/logements.json"

export const FILTER_DEFS = [
  { id: "all", label: "Tous" },
  { id: "rive-droite", label: "Paris Rive Droite" },
  { id: "rive-gauche", label: "Paris Rive Gauche" },
  { id: "grand-paris", label: "Hors Paris" },
]

export const areas = areaOptions(logements)
const scopes = [...FILTER_DEFS, ...areas]
export const equipmentByListing = new Map(logements.map(item => [item, amenitiesOf(item)]))

export function catalogueResults(params) {
  const activeFilter = scopes.find(({ id }) => id === params.get("secteur"))?.id ?? "all"
  const topRated = params.get("note") === "5" || params.get("secteur") === "top-rated"
  const selected = amenityOptions.filter(({ id }) => params.getAll("equipement").includes(id))
  const equipped = logements.filter((item) =>
    selected.every(({ label }) => equipmentByListing.get(item).has(label)),
  )
  const matching = topRated ? equipped.filter((item) => Number(item.rating) === 5) : equipped
  const ratedCount = equipped.filter((item) => matchesSectorFilter(item, activeFilter) && Number(item.rating) === 5).length
  const filteredListings = matching.filter((item) => matchesSectorFilter(item, activeFilter))

  const sectors = params.getAll("secteur")
  const ratings = params.getAll("note")
  const invalidFilters = sectors.length > 1 || ratings.length > 1 ||
    sectors.some(value => value !== "top-rated" && value !== activeFilter) ||
    ratings.some(value => value !== "5") ||
    params.getAll("equipement").length !== selected.length

  return { activeFilter, topRated, selected, matching, ratedCount, filteredListings, invalidFilters }
}
