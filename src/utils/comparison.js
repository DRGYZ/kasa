import listings from "../data/logements.json"
import { sharedRoom } from "./roomViews"

const byId = new Map(listings.map(listing => [listing.id, listing]))

export function readSelection(params) {
  return [...new Set(params.getAll("comparer"))]
    .map(id => byId.get(id))
    .filter(Boolean)
    .slice(0, 3)
}

export function withSelection(params, selection) {
  const next = new URLSearchParams(params)
  next.delete("comparer")
  const included = selection.slice(0, 3)
  if (!sharedRoom(next, included)) next.delete("piece")
  included.forEach(({ id }) => next.append("comparer", id))
  return next
}

export function housingLink(id, photoIndex = 0) {
  return {
    pathname: `/housing/${id}`,
    search: photoIndex ? `?photo=${photoIndex + 1}` : "",
  }
}
