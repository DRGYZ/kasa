import { expect, it } from "vitest"
import listings from "../data/logements.json"
import { catalogueResults, filterParams, moreAmenities } from "./catalogue"
import { alternatives, includeSelection } from "./alternatives"
import { amenitiesOf, amenityOptions, matchingAmenities } from "./amenities"
import { areaOptions, matchesSectorFilter, places } from "./location"

it("vérifie les compromis et leurs compteurs pour les cinq filtres principaux", () => {
  const searches = []
  const locations = [...areaOptions(listings), ...places].map(area => area.id)
  for (const sector of ["all", "rive-droite", "rive-gauche", "grand-paris", ...locations]) {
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

it("retrouve les lieux cités sans les confondre avec les adresses", () => {
  for (const { id, label } of places) {
    const expected = listings.filter(item => item.tags.includes(label))
    expect(expected.length).toBeGreaterThan(0)
    const result = catalogueResults(new URLSearchParams({ secteur: id }))
    expect(result.invalidFilters).toBe(false)
    expect(result.filteredListings).toEqual(expected)
  }
  const marais = catalogueResults(new URLSearchParams("secteur=lieu-marais"))
  expect(marais.filteredListings.map(item => item.id)).toEqual(["7af00cd6", "2cf259e1", "5323c29b"])
  expect(catalogueResults(new URLSearchParams("secteur=lieu-parc")).invalidFilters).toBe(true)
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
        pair.every(option => matchingAmenities(listing).has(option.label))))
    }
  }
})

it("rétablit les critères sans écraser les nouveaux logements ni la pièce", () => {
  const criteria = new URLSearchParams("secteur=ecouen&note=5&equipement=wifi&equipement=parking&comparer=ancien")
  const original = catalogueResults(criteria)
  const snapshot = filterParams(new URLSearchParams(), original.activeFilter, original.selected, original.topRated)
  expect(snapshot.has("comparer")).toBe(false)
  const current = new URLSearchParams("secteur=grand-paris&comparer=c67ab8a7&comparer=b9123946&piece=cuisine")
  const prior = catalogueResults(snapshot)
  const next = filterParams(current, prior.activeFilter, prior.selected, prior.topRated)
  expect(next.getAll("comparer")).toEqual(["c67ab8a7", "b9123946"])
  expect(next.get("piece")).toBe("cuisine")
  expect(current.get("secteur")).toBe("grand-paris")
  expect(catalogueResults(next)).toMatchObject({
    activeFilter: "ecouen", topRated: true, selected: original.selected, invalidFilters: false,
  })
})

it.each([
  ["frigo", "frigo-americain", "0979876d", 10],
  ["lit", "lit-king-size", "bc6f7112", 2],
])("inclut les variantes de %s sans présumer du modèle", (general, specific, id, count) => {
  const search = query => catalogueResults(new URLSearchParams(query))
  const broad = search("equipement=" + general)
  const exact = search("equipement=" + specific)
  const both = search("equipement=" + general + "&equipement=" + specific)
  expect(broad.filteredListings).toHaveLength(count)
  expect(exact.filteredListings.map(item => item.id)).toEqual([id])
  expect(both.filteredListings).toEqual(exact.filteredListings)
  expect(both.countsWithout.get(exact.selected[0])).toBe(count)
  expect(both.countsWithout.get(broad.selected[0])).toBe(1)
  expect(alternatives(exact.filteredListings, "all", broad.selected, false)).toEqual([])
  expect(amenitiesOf(exact.filteredListings[0]).has(broad.selected[0].label)).toBe(false)
})

it("élargit le secteur du comparatif seulement si chaque annonce reste dans la zone", () => {
  const recover = (area, ...ids) => includeSelection(ids.map(id => listings.find(item => item.id === id)), area, [], false)
  expect(recover("paris-17e", "c67ab8a7")).toBeNull()
  expect(recover("paris-17e", "c67ab8a7", "b9123946")).toMatchObject({
    sector: "rive-droite", widerLabel: "Paris Rive Droite", label: "", cost: 1,
  })
  expect(recover("paris-6e", "bc6f7112", "cb2f9222", "6ff132c6").sector).toBe("rive-gauche")
  expect(recover("ecouen", "af6d2d48", "7cbb378e").sector).toBe("grand-paris")
  expect(recover("paris-6e", "bc6f7112", "cb2f9222", "b9123946")).toMatchObject({
    sector: "all", widerLabel: null, label: "secteur",
  })
  expect(recover("rive-gauche", "b9123946").sector).toBe("all")
})
