import Comparison from "../components/Comparison"
import { useSearchParams } from "react-router-dom"
import Banner from "../components/Banner"
import HousingCard from "../components/HousingCard"
import logements from "../data/logements.json"
import { matchesSectorFilter } from "../utils/location"

const FILTER_DEFS = [
  { id: "all", label: "Tous" },
  { id: "rive-droite", label: "Paris Rive Droite" },
  { id: "rive-gauche", label: "Paris Rive Gauche" },
  { id: "grand-paris", label: "Grand Paris" },
  { id: "top-rated", label: "Note 5/5" },
]

const AMENITIES = [
  { id: "wifi", label: "Wi-Fi", values: ["WIFI", "Wi-fi"] },
  { id: "parking", label: "Parking", values: ["Parking"] },
  { id: "lift", label: "Ascenseur", values: ["Ascenseur"] },
  { id: "desk", label: "Bureau", values: ["Bureau"] },
  { id: "washer", label: "Lave-linge", values: ["Machine à laver"] },
]

export default function Home() {
  const [params, setParams] = useSearchParams()
  const comparison = [...new Set(params.getAll("comparer"))]
    .map((id) => logements.find((listing) => listing.id === id))
    .filter(Boolean)
    .slice(0, 3)

  function toggleListing(listing) {
    const next = new URLSearchParams(params)
    next.delete("comparer")
    const updated = comparison.includes(listing)
      ? comparison.filter((item) => item !== listing)
      : [...comparison, listing]
    updated.slice(0, 3).forEach(({ id }) => next.append("comparer", id))
    setParams(next, { replace: true, preventScrollReset: true })
  }

  const activeFilter = FILTER_DEFS.find(({ id }) => id === params.get("secteur"))?.id ?? "all"
  const selected = AMENITIES.filter(({ id }) => params.getAll("equipement").includes(id))
  const matching = logements.filter((item) =>
    selected.every(({ values }) => values.some((name) => item.equipments.includes(name))),
  )
  const filteredListings = matching.filter((item) => matchesSectorFilter(item, activeFilter))

  function changeFilters(sector, amenities) {
    const next = new URLSearchParams(params)
    next.delete("secteur")
    next.delete("equipement")
    if (sector !== "all") next.set("secteur", sector)
    amenities.forEach(({ id }) => next.append("equipement", id))
    setParams(next, { replace: true })
  }

  return (
    <main className="home">
      <Banner
        className="banner--home"
        eyebrow="Sélection architecturale · Paris"
        title="Chez vous, partout et ailleurs"
        subtitle="Comparez plusieurs pièces avant d'ouvrir une fiche. 20 annonces fictives à Paris et en Île-de-France."
      />

      <div className="filter-bar">
        <div className="filter-pills" role="group" aria-label="Filtrer par secteur">
          {FILTER_DEFS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              className="filter-pill"
              aria-pressed={activeFilter === filter.id}
              onClick={() => changeFilters(filter.id, selected)}
            >
              <span>{filter.label}</span>
              <span className="filter-pill__count">{matching.filter((item) => matchesSectorFilter(item, filter.id)).length}</span>
            </button>
          ))}
        </div>

        <p className="filter-meta" role="status">
          {filteredListings.length} logement{filteredListings.length > 1 ? "s" : ""} affiché{filteredListings.length > 1 ? "s" : ""}
        </p>
      </div>

      <div className="amenities" role="group" aria-label="Équipements indispensables">
        <strong>Équipements</strong>
        {AMENITIES.map((option) => (
          <label key={option.id}>
            <input
              type="checkbox"
              checked={selected.includes(option)}
              onChange={(event) => changeFilters(activeFilter, event.target.checked
                ? [...selected, option]
                : selected.filter((item) => item !== option))}
            />
            {option.label}
          </label>
        ))}
        <button type="button" className="filter-pill" disabled={!selected.length && activeFilter === "all"}
          onClick={() => changeFilters("all", [])}>Réinitialiser</button>
      </div>

      <Comparison listings={comparison} onRemove={toggleListing} />

      {!filteredListings.length && (
        <p>Aucun logement ne réunit ces critères. Retirez un équipement ou changez de secteur.</p>
      )}
      <section className="home__grid" aria-label="Annonces Kasa">
        {filteredListings.map((item, index) => (
          <HousingCard
            key={item.id}
            id={item.id}
            title={item.title}
            compared={comparison.includes(item)}
            limitReached={comparison.length === 3}
            onCompare={() => toggleListing(item)}
            cover={item.cover}
            pictures={item.pictures}
            location={item.location}
            rating={item.rating}
            tags={item.tags}
            host={item.host}
            loading={index < 4 ? "eager" : "lazy"}
          />
        ))}
      </section>
    </main>
  )
}
