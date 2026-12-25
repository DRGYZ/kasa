import { expect, it } from "vitest"
import listings from "../data/logements.json"
import { retainedRoom, roomIndex, roomViews, sharedRoom } from "./roomViews"
import { withSelection } from "./comparison"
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

it("distingue un coin repas visible d’une cuisine sans sièges visibles", () => {
  const withSeats = listings.find(item => item.id === "7af00cd6")
  const withoutSeats = listings.find(item => item.id === "46d188c5")
  const params = new URLSearchParams("piece=repas")
  const room = sharedRoom(params, [withoutSeats, withSeats])
  expect(room.label).toBe("Coin repas")
  expect(photoCaption(withSeats.pictures[roomIndex(withSeats, room)])).toContain("trois chaises hautes")
  expect(roomIndex(withoutSeats, room)).toBe(-1)
  expect(sharedRoom(params, [withoutSeats, listings[0]])).toBeUndefined()
})

it("ne déduit aucune vue des équipements ou du nom du logement", () => {
  const kitchen = roomViews.find(room => room.label === "Cuisine")
  expect(roomIndex({ pictures: [], equipments: ["Cuisine"] }, kitchen)).toBe(-1)
  expect(listings.every(item => roomViews.some(room => roomIndex(item, room) >= 0))).toBe(true)
})

it("n’ouvre que les vues uniques et disponibles dans le comparatif partagé", () => {
  const params = new URLSearchParams("piece=cuisine")
  const pair = listings.filter(item => ["c67ab8a7", "b9123946"].includes(item.id))
  expect(sharedRoom(params, pair)?.label).toBe("Cuisine")
  expect(sharedRoom(params, pair.slice(0, 1))).toBeUndefined()
  expect(sharedRoom(params, [{ pictures: [] }, { pictures: [] }])).toBeUndefined()
  params.append("piece", "cuisine")
  expect(sharedRoom(params, pair)).toBeUndefined()
  expect(sharedRoom(new URLSearchParams("piece=inconnue"), pair)).toBeUndefined()
})

it("retire la pièce du lien quand sa dernière photo quitte la sélection", () => {
  const params = new URLSearchParams("piece=cuisine&note=5")
  const [kitchen, first, second] = ["c67ab8a7", "b9123946", "f72a452f"].map(id =>
    listings.find(item => item.id === id))
  expect(withSelection(params, [first, kitchen]).get("piece")).toBe("cuisine")
  expect(retainedRoom([first, kitchen], "Cuisine")).toBe("Cuisine")
  expect(retainedRoom([first, second], "Cuisine")).toBeNull()
  expect(retainedRoom([kitchen], "Cuisine")).toBeNull()
  const edited = withSelection(params, [first, second])
  expect(edited.has("piece")).toBe(false)
  expect(edited.getAll("comparer")).toEqual([first.id, second.id])
  expect(edited.get("note")).toBe("5")
  expect(params.get("piece")).toBe("cuisine")
})
