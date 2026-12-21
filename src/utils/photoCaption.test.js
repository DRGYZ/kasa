import { expect, it } from "vitest"
import listings from "../data/logements.json"
import captions from "../data/photoCaptions.json"
import { photoCaption } from "./photoCaption"

it("associe chaque photo du catalogue à sa propre légende", () => {
  const files = listings.flatMap(home => home.pictures)
  const descriptions = files.map(photoCaption)
  expect(new Set(descriptions).size).toBe(files.length)
  expect(descriptions).toEqual(expect.arrayContaining(Object.values(captions)))
  for (const description of descriptions) expect(description).toMatch(/\S.{15}/)
  expect(photoCaption("unknown.jpg")).toBeUndefined()
})

it("suit le fichier même si les photos apparaissent dans le désordre", () => {
  const listing = listings.find(home => home.id === "5323c29b")
  expect(photoCaption(listing.pictures[0])).toContain("coussins rouges")
  expect(photoCaption(listing.pictures[1])).toContain("Télévision")
})
