import listings from "../data/logements.json"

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
  if (selection.length < 2) next.delete("piece")
  selection.slice(0, 3).forEach(({ id }) => next.append("comparer", id))
  return next
}

export function housingLink(id, photoIndex = 0) {
  return {
    pathname: `/housing/${id}`,
    search: photoIndex ? `?photo=${photoIndex + 1}` : "",
  }
}
