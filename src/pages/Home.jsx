import { alternatives } from "../utils/alternatives"
import { amenityOptions, amenitiesOf } from "../utils/amenities"
import Comparison from "../components/Comparison"
import { useSearchParams } from "react-router-dom"
import Banner from "../components/Banner"
import HousingCard from "../components/HousingCard"
import logements from "../data/logements.json"
import { areaOptions, matchesSectorFilter } from "../utils/location"

const FILTER_DEFS = [
  { id: "all", label: "Tous" },
  { id: "rive-droite", label: "Paris Rive Droite" },
  { id: "rive-gauche", label: "Paris Rive Gauche" },
  { id: "grand-paris", label: "Grand Paris" },
]

const areas = areaOptions(logements)
const scopes = [...FILTER_DEFS, ...areas]
const equipmentByListing = new Map(logements.map(item => [item, amenitiesOf(item)]))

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

  function viewComparison() {
    const heading = document.querySelector("#comparison h2")
    heading.focus({ preventScroll: true })
    heading.scrollIntoView?.({ block: "start" })
  }

  function removeListing(item) {
    toggleListing(item)
    if (comparison.length > 1) viewComparison()
    else {
      const target = document.getElementById(`compare-${item.id}`) ?? document.querySelector(".filter-pill[aria-pressed=true]") ?? document.querySelector(".area-select")
      target.focus()
    }
  }

  const activeFilter = scopes.find(({ id }) => id === params.get("secteur"))?.id ?? "all"
  const topRated = params.get("note") === "5" || params.get("secteur") === "top-rated"
  const selected = amenityOptions.filter(({ id }) => params.getAll("equipement").includes(id))
  const equipped = logements.filter((item) =>
    selected.every(({ label }) => equipmentByListing.get(item).has(label)),
  )
  const matching = topRated ? equipped.filter((item) => Number(item.rating) === 5) : equipped
  const ratedCount = equipped.filter((item) => matchesSectorFilter(item, activeFilter) && Number(item.rating) === 5).length
  const filteredListings = matching.filter((item) => matchesSectorFilter(item, activeFilter))

  function recoverFilters(sector, amenities, rating = topRated) {
    changeFilters(sector, amenities, rating)
    document.querySelector(".filter-meta").focus()
  }

  function changeFilters(sector, amenities, rating = topRated) {
    const next = new URLSearchParams(params)
    next.delete("secteur")
    next.delete("note")
    if (rating) next.set("note", "5")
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
        subtitle="Comparez jusqu’à trois logements parmi 20 annonces fictives en Île-de-France."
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

        <select
          className="area-select"
          aria-label="Arrondissement ou commune"
          value={areas.some(area => area.id === activeFilter) ? activeFilter : "all"}
          onChange={event => changeFilters(event.target.value, selected)}
        >
          <option value="all">Arrondissement ou commune</option>
          {areas.map(({ id, label }) => (
            <option key={id} value={id}>
              {label} ({matching.filter(item => matchesSectorFilter(item, id)).length})
            </option>
          ))}
        </select>
        <button type="button" className="filter-pill rating-filter" aria-pressed={topRated}
          onClick={() => changeFilters(activeFilter, selected, !topRated)}>
          Note 5/5 <span className="filter-pill__count">{ratedCount}</span>
        </button>
        <p className="filter-meta" role="status" tabIndex={-1}>
          {filteredListings.length} logement{filteredListings.length > 1 ? "s" : ""} affiché{filteredListings.length > 1 ? "s" : ""}
        </p>
      </div>

      <div className="amenities" role="group" aria-label="Équipements indispensables">
        <strong>Équipements</strong>
        {amenityOptions.map((option) => (
          <label key={option.id}>
            <input
              type="checkbox"
              checked={selected.includes(option)}
              onChange={(event) => changeFilters(activeFilter, event.target.checked
                ? [...selected, option]
                : selected.filter((item) => item !== option))}
            />
            {option.label}
            <span className="filter-pill__count">
              {filteredListings.filter(item => equipmentByListing.get(item).has(option.label)).length}
            </span>
          </label>
        ))}
        <button type="button" className="filter-pill" disabled={!topRated && !selected.length && activeFilter === "all"}
          onClick={() => recoverFilters("all", [], false)}>Réinitialiser</button>
      </div>

      <Comparison listings={comparison} onRemove={removeListing} />

      {!filteredListings.length && (
        <div className="no-matches">
          <p>Aucun logement ne réunit ces critères. Essayez une recherche proche.</p>
          {alternatives(logements, activeFilter, selected, topRated).map(option => (
            <button key={option.label} className="filter-pill" type="button"
              onClick={() => recoverFilters(option.sector, option.amenities, option.topRated)}>
              Retirer {option.label} · {option.count} logement{option.count > 1 ? "s" : ""}
            </button>
          ))}
        </div>
      )}
      <section className="home__grid" aria-label="Annonces Kasa">
        {filteredListings.map((item, index) => (
          <HousingCard
            key={item.id}
            id={item.id}
            title={item.title}
            compared={comparison.includes(item)}
            comparisonCount={comparison.length}
            onViewComparison={viewComparison}
            onCompare={() => toggleListing(item)}
            cover={item.cover}
            pictures={item.pictures}
            location={item.location}
            rating={item.rating}
            tags={item.tags}
            host={item.host}
            loading={index < 2 ? "eager" : "lazy"}
          />
        ))}
      </section>
    </main>
  )
}
