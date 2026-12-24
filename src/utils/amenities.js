const aliases = new Map([
  ["WIFI", "Wi-Fi"], ["Wi-fi", "Wi-Fi"], ["TV", "Télévision"],
  ["Sèche Cheveux", "Sèche-cheveux"], ["Sèche linge", "Sèche-linge"],
  ["Chambre Séparée", "Chambre séparée"], ["Micro-Ondes", "Micro-ondes"],
  ["Frigo Américain", "Frigo américain"], ["Lit King Size", "Lit king size"],
  ["SDB", "Salle de bains"], ["Machine à laver", "Lave-linge"],
])

export const amenityOptions = [
  { id: "wifi", label: "Wi-Fi" },
  { id: "parking", label: "Parking" },
  { id: "lift", label: "Ascenseur" },
  { id: "desk", label: "Bureau" },
  { id: "washer", label: "Lave-linge" },
]

// Filters, comparison and listing details use the same labels.
export function amenitiesOf(listing) {
  return new Set(listing.equipments.map(name => aliases.get(name) ?? name))
}

// Only an explicit subtype implies its category. Never infer the reverse,
// or assume a fitted kitchen includes a particular appliance.
const categories = new Map([
  ["Frigo américain", "Frigo"],
  ["Lit king size", "Lit"],
])

export function amenityCategory(label) {
  return categories.get(label)
}

export function matchingAmenities(listing) {
  const names = amenitiesOf(listing)
  for (const [model, category] of categories) {
    if (names.has(model)) names.add(category)
  }
  return names
}
