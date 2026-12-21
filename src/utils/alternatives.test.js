import { expect, it } from "vitest"
import listings from "../data/logements.json"
import { catalogueResults } from "./catalogue"
import { alternatives } from "./alternatives"
import { amenitiesOf, amenityOptions } from "./amenities"
import { areaOptions, matchesSectorFilter } from "./location"

it("vérifie les compromis et leurs compteurs pour toutes les recherches possibles", () => {
  const searches = []
  for (const sector of ["all", "rive-droite", "rive-gauche", "grand-paris", ...areaOptions(listings).map(area => area.id)]) {
    for (const topRated of [true, false]) {
      for (let mask = 0; mask < 2 ** amenityOptions.length; mask++) {
        const amenities = amenityOptions.filter((_, bit) => mask & (1 << bit))
        const results = listings.filter(item =>
          matchesSectorFilter(item, sector) && (!topRated || Number(item.rating) === 5) &&
          amenities.every(({ label }) => amenitiesOf(item).has(label)),
        )
        const params = new URLSearchParams({ secteur: sector })
        if (topRated) params.set("note", "5")
        for (const { id } of amenities) params.append("equipement", id)
        expect(catalogueResults(params).filteredListings).toEqual(results)
        const count = results.length
        const size = amenities.length + Number(sector !== "all") + Number(topRated)
        searches.push({ sector, topRated, amenities, count, size })
      }
    }
  }

  for (const query of searches) {
    const actual = alternatives(listings, query.sector, query.amenities, query.topRated)
    if (query.count) {
      expect(actual).toEqual([])
      continue
    }
    const possible = searches.filter(candidate =>
      candidate.count && (candidate.sector === "all" || candidate.sector === query.sector) &&
      (!candidate.topRated || query.topRated) &&
      candidate.amenities.every(option => query.amenities.includes(option)),
    )
    const best = Math.max(...possible.map(candidate => candidate.size))
    const expected = possible.filter(candidate => candidate.size === best)
    expect(actual).toHaveLength(expected.length)
    for (const { sector, topRated, amenities, count } of expected) {
      expect(actual).toContainEqual(expect.objectContaining({ sector, topRated, amenities, count }))
    }
  }
})

it("conserve les anciens liens tout en distinguant Paris et les autres localités", () => {
  const outside = listings.filter(item => matchesSectorFilter(item, "grand-paris"))
  expect(outside).toHaveLength(5)
  expect(areaOptions(outside)).toContainEqual({ id: "ecouen", label: "Écouen" })
  expect(outside.filter(item => matchesSectorFilter(item, "ecouen"))).toHaveLength(1)
  expect(matchesSectorFilter({ location: "Île-de-France - Paris 12e" }, "grand-paris")).toBe(false)
})
