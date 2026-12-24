// Curated primary views, keyed by file rather than gallery position.
// A missing photo says nothing about whether the room exists.
export const roomViews = [
  { slug: "sejour", label: "Séjour", files: ["20-1", "1-1", "2-2", "3-1", "4-1", "5-3", "6-1", "7-1", "9-1", "10-1", "11-2", "12-3", "13-2", "15-1", "16-1", "18-2", "19-1"] },
  { slug: "couchage", label: "Couchage", files: ["1-2", "2-1", "3-3", "4-2", "5-1", "7-3", "8-1", "9-3", "11-3", "13-3", "14-1", "15-4", "16-2", "17-1"] },
  { slug: "cuisine", label: "Cuisine", files: ["20-3", "2-3", "3-2", "4-5", "6-3", "7-4", "8-4", "9-1", "10-3", "12-2", "13-6", "14-5", "15-2", "16-3", "18-3"] },
  // Include a kitchen counter only when the seats are visible.
  { slug: "repas", label: "Coin repas", files: ["1-3", "3-2", "4-6", "6-2", "10-2", "11-2", "13-2", "14-4", "16-5"] },
  { slug: "sanitaires", label: "Sanitaires", files: ["1-4", "2-4", "3-4", "7-5", "8-5", "9-4", "11-4", "13-5", "15-5"] },
]

export function roomIndex(listing, room) {
  return listing.pictures.findIndex(src =>
    room.files.some(file => src.endsWith("/accommodation-" + file + ".jpg")),
  )
}

function availableRoom(listings, room) {
  return Boolean(room && listings.length >= 2 && listings.some(item => roomIndex(item, room) >= 0))
}

// A locally opened room belongs to the visit. Keep it through edits
// without writing it into a general comparison link.
export function retainedRoom(listings, label) {
  const room = roomViews.find(view => view.label === label)
  return availableRoom(listings, room) ? room.label : null
}

export function sharedRoom(params, listings) {
  const values = params.getAll("piece")
  if (values.length !== 1) return undefined
  return roomViews.find(room => room.slug === values[0] && availableRoom(listings, room))
}
