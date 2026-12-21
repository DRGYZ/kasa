import { expect, it } from "vitest"
import listings from "../data/logements.json"
import { catalogueResults, moreAmenities } from "./catalogue"
import { alternatives } from "./alternatives"
import { amenitiesOf, amenityOptions } from "./amenities"
import { areaOptions, matchesSectorFilter } from "./location"

it("vérifie les compromis et leurs compteurs pour les cinq filtres principaux", () => {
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
        const view = catalogueResults(params)
        expect(view.filteredListings).toEqual(results)
        const original = listings.find(item => matchesSectorFilter(item, sector))
        const region = ["rive-droite", "rive-gauche", "grand-paris"].find(id => matchesSectorFilter(original, id))
        const nearby = view.matching.filter(item => matchesSectorFilter(item, region))
        if (!results.length && nearby.length && nearby.length < view.matching.length) {
          expect(view.wider).toMatchObject({ id: region, count: nearby.length })
        } else {
          expect(view.wider).toBeNull()
        }
        const toggled = new URLSearchParams(params)
        if (topRated) toggled.delete("note")
        else toggled.set("note", "5")
        expect(view.ratedCount).toBe(catalogueResults(toggled).filteredListings.length)
        for (const option of amenities) {
          const fewer = new URLSearchParams(params)
          fewer.delete("equipement", option.id)
          expect(view.countsWithout.get(option)).toBe(catalogueResults(fewer).filteredListings.length)
        }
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

it("retrouve chaque équipement du catalogue et ses combinaisons par paire", () => {
  const options = [...amenityOptions, ...moreAmenities]
  expect(new Set(options.map(item => item.id)).size).toBe(options.length)
  expect(new Set(options.map(item => item.label))).toEqual(new Set(listings.flatMap(item => [...amenitiesOf(item)])))
  for (const [index, first] of options.entries()) {
    for (const second of [null, ...options.slice(index + 1)]) {
      const pair = second ? [first, second] : [first]
      const params = new URLSearchParams(pair.map(option => ["equipement", option.id]))
      const result = catalogueResults(params)
      expect(result.invalidFilters).toBe(false)
      expect(result.filteredListings).toEqual(listings.filter(listing =>
        pair.every(option => amenitiesOf(listing).has(option.label))))
    }
  }
})
