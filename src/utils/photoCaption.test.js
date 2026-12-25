import { expect, it } from "vitest"
import listings from "../data/logements.json"
import captions from "../data/photoCaptions.json"
import { photoCaption, photoLabel } from "./photoCaption"

it("associe chaque photo du catalogue à sa propre légende", () => {
  const files = listings.flatMap(home => home.pictures)
  const descriptions = files.map(photoCaption)
  expect(new Set(descriptions).size).toBe(files.length)
  expect(descriptions).toEqual(expect.arrayContaining(Object.values(captions).map(item => item.description)))
  for (const description of descriptions) expect(description).toMatch(/\S.{15}/)
  expect(photoCaption("unknown.jpg")).toBeUndefined()
})

it("suit le fichier même si les photos apparaissent dans le désordre", () => {
  const listing = listings.find(home => home.id === "5323c29b")
  expect(photoCaption(listing.pictures[0])).toContain("coussins rouges")
  expect(photoCaption(listing.pictures[1])).toContain("Télévision")
})

it("distingue les vues de chaque logement avant le chargement des photos", () => {
  for (const home of listings) {
    const labels = home.pictures.map(photoLabel)
    expect(new Set(labels).size).toBe(home.pictures.length)
    for (const label of labels) expect(label).toMatch(/\S/)
  }
  expect(photoLabel(listings[0].pictures[2])).toBe("Cuisine")
  expect(photoLabel("unknown.jpg")).toBeUndefined()
})
