import { expect, it } from "vitest"
import listings from "../data/logements.json"
import { roomIndex, roomViews } from "./roomViews"
import { photoCaption } from "./photoCaption"

it("associe chaque vue à un fichier du catalogue sans dépendre de l’ordre des photos", () => {
  for (const room of roomViews) {
    const found = []
    for (const item of listings) {
      const index = roomIndex(item, room)
      if (index < 0) continue
      expect(photoCaption(item.pictures[index])).toBeTruthy()
      found.push(item.pictures[index].split("/").at(-1))
      const pictures = [...item.pictures].reverse()
      expect(pictures[roomIndex({ pictures }, room)]).toBe(item.pictures[index])
    }
    expect(found.sort()).toEqual(room.files.map(file => "accommodation-" + file + ".jpg").sort())
  }
})

it("ne déduit aucune vue des équipements ou du nom du logement", () => {
  const kitchen = roomViews.find(room => room.label === "Cuisine")
  expect(roomIndex({ pictures: [], equipments: ["Cuisine"] }, kitchen)).toBe(-1)
  expect(listings.every(item => roomViews.some(room => roomIndex(item, room) >= 0))).toBe(true)
})
